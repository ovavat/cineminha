import * as webpushModule from "web-push";
const webpush = webpushModule.default?.sendNotification ? webpushModule.default : webpushModule;

const {
  SUPABASE_URL,
  SUPABASE_KEY,
  VAPID_PUBLIC_KEY,
  VAPID_PRIVATE_KEY,
  VAPID_SUBJECT = "mailto:ovavat@cineminha.app",
  PUSH_EVENT = "",
  PUSH_MODE = "streak",
  PUSH_TITLE = "🍿 Cineminha do Ovavat",
  PUSH_BODY = "",
  PUSH_TARGET = "all",
  PUSH_USERNAME = ""
} = process.env;

if (!SUPABASE_URL || !SUPABASE_KEY || !VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) {
  console.error("Faltam variáveis de ambiente (SUPABASE_URL, SUPABASE_KEY, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY).");
  process.exit(1);
}

webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);

function getBrazilNowParts() {
  const now = new Date();
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).formatToParts(now);
  const y = parts.find(p => p.type === "year")?.value;
  const m = parts.find(p => p.type === "month")?.value;
  const d = parts.find(p => p.type === "day")?.value;
  const hh = Number(parts.find(p => p.type === "hour")?.value ?? 0) % 24;
  const mm = Number(parts.find(p => p.type === "minute")?.value ?? 0);
  return {
    iso: `${y}-${m}-${d}`,
    hour: hh,
    minute: mm,
    timeLabel: `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`
  };
}

async function supabaseFetch(path, options = {}) {
  const baseHeaders = {
    apikey: SUPABASE_KEY,
    "Content-Type": "application/json"
  };
  // Chaves JWT (service_role / anon) e sb_publishable aceitam Bearer; chaves sb_secret usam apenas apikey
  if (!SUPABASE_KEY.startsWith("sb_secret_")) {
    baseHeaders.Authorization = `Bearer ${SUPABASE_KEY}`;
  }
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...options,
    headers: {
      ...baseHeaders,
      ...(options.headers || {})
    }
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Supabase HTTP ${res.status}: ${text}`);
  }
  return res;
}

function hasPlayedToday(profile, todayIso) {
  if (!profile) return false;
  if (
    profile.daily_progress &&
    profile.daily_progress.date === todayIso &&
    profile.daily_progress.completed === true
  ) {
    return true;
  }
  if (profile.stats && profile.stats.history && profile.stats.history[todayIso]) {
    return true;
  }
  if (profile.stats && profile.stats.lastCompletedDate === todayIso) {
    return true;
  }
  return false;
}

async function main() {
  const brNow = getBrazilNowParts();
  const todayIso = brNow.iso;
  console.log(`[Ovavat Push] Evento=${PUSH_EVENT || "local"} | Modo=${PUSH_MODE} | BRT=${todayIso} ${brNow.timeLabel}`);

  // Proteção contra atrasos extremos do cron do GitHub Actions:
  // nunca envia lembrete automático de streak fora da janela noturna (22:00–23:59 BRT)
  if (PUSH_EVENT === "schedule" && PUSH_MODE === "streak" && brNow.hour < 22) {
    console.log(`[Ovavat Push] Cancelado: o cron atrasou e disparou fora da janela noturna (${brNow.timeLabel} BRT).`);
    return;
  }

  const minsLeft = Math.max(1, (24 - brNow.hour) * 60 - brNow.minute);
  const countdownText = minsLeft <= 50
    ? `faltam ${minsLeft} min pra meia-noite`
    : minsLeft <= 70
      ? "falta 1 hora pra meia-noite"
      : "o desafio de hoje fecha à meia-noite";

  const subsRes = await supabaseFetch("push_subscriptions?select=endpoint,p256dh,auth,username&limit=500");
  const subscriptions = await subsRes.json();

  if (!Array.isArray(subscriptions) || subscriptions.length === 0) {
    console.log("Nenhum aparelho inscrito em push_subscriptions.");
    return;
  }

  const profRes = await supabaseFetch("profiles?select=username,display_name,stats,daily_progress&limit=200");
  const profiles = await profRes.json();
  const profileByUser = new Map(
    (profiles || []).map(p => [String(p.username || "").toLowerCase().trim(), p])
  );

  let sent = 0;
  let skipped = 0;
  let removed = 0;

  for (const sub of subscriptions) {
    const uname = sub.username ? String(sub.username).toLowerCase().trim() : null;
    const profile = uname ? profileByUser.get(uname) : null;
    const playedToday = hasPlayedToday(profile, todayIso);

    let payload = null;

    if (PUSH_MODE === "streak") {
      if (playedToday) {
        skipped++;
        continue;
      }
      const streak = Number(profile?.stats?.currentStreak) || 0;
      const name = profile?.display_name || "";
      if (streak > 0) {
        const capCountdown = countdownText.charAt(0).toUpperCase() + countdownText.slice(1);
        payload = {
          title: `🔥 Não perca sua streak de ${streak} ${streak === 1 ? "dia" : "dias"}!`,
          body: `${name ? `${name}, ${countdownText}` : capCountdown}! Jogue o desafio de hoje no Ovavat.`,
          url: "./index.html",
          tag: `ovavat-streak-${todayIso}`
        };
      } else {
        payload = {
          title: "🍿 Ainda dá tempo de jogar hoje!",
          body: "O desafio diário do Cineminha do Ovavat fecha à meia-noite.",
          url: "./index.html",
          tag: `ovavat-streak-${todayIso}`
        };
      }
    } else {
      // Modo manual
      if (!PUSH_BODY.trim()) {
        console.error("Mensagem vazia no envio manual (PUSH_BODY).");
        process.exit(1);
      }
      if (PUSH_TARGET === "pending_today" && playedToday) {
        skipped++;
        continue;
      }
      if (PUSH_TARGET === "custom_user") {
        const wanted = PUSH_USERNAME.toLowerCase().replace(/^@/, "").trim();
        if (!wanted || uname !== wanted) {
          skipped++;
          continue;
        }
      }
      payload = {
        title: PUSH_TITLE.trim() || "🍿 Cineminha do Ovavat",
        body: PUSH_BODY.trim(),
        url: "./index.html",
        tag: `ovavat-manual-${Date.now()}`
      };
    }

    const pushSubscription = {
      endpoint: sub.endpoint,
      keys: {
        p256dh: sub.p256dh,
        auth: sub.auth
      }
    };

    try {
      await webpush.sendNotification(pushSubscription, JSON.stringify(payload));
      sent++;
    } catch (err) {
      const code = err && err.statusCode;
      console.warn(`Falha ao enviar para ${uname || "anon"} (HTTP ${code || "?"}):`, err.message);
      // Remove inscrições expiradas/revogadas automaticamente
      if (code === 404 || code === 410) {
        await supabaseFetch(
          `push_subscriptions?endpoint=eq.${encodeURIComponent(sub.endpoint)}`,
          { method: "DELETE", headers: { Prefer: "return=minimal" } }
        ).catch(() => {});
        removed++;
      }
    }
  }

  console.log(`[Ovavat Push] Concluído: ${sent} enviadas | ${skipped} puladas | ${removed} expiradas removidas.`);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
