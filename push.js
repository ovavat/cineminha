// ============================================================================
// CINEMINHA DO OVAVAT • WEB PUSH NOTIFICATIONS (ANDROID & iOS PWA)
// ============================================================================

(function () {
  const VAPID_PUBLIC_KEY =
    "BNXOo6qVM9s6V22cRBnehBtVikR-6yzk6tA6XCFILil6MxO02aRXUln378DxIzhtodxTtPFESSJJiBpL9v7yjEc";
  const PROMPT_SEEN_KEY = "ovavat_push_prompt_seen_v1";

  let swRegistration = null;
  let isBusy = false;

  function isMobileDevice() {
    const ua = navigator.userAgent || "";
    const touchIosIpad = navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
    return /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || touchIosIpad;
  }

  function isIosDevice() {
    const ua = navigator.userAgent || "";
    return /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  }

  function isStandalonePwa() {
    return Boolean(
      (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) ||
      window.navigator.standalone === true
    );
  }

  function isPushSupported() {
    return (
      typeof window !== "undefined" &&
      "serviceWorker" in navigator &&
      "PushManager" in window &&
      "Notification" in window
    );
  }

  function urlBase64ToUint8Array(base64String) {
    const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; ++i) {
      outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
  }

  function getCurrentUsername() {
    try {
      if (typeof state !== "undefined" && state.profileSession && state.profileSession.username) {
        return String(state.profileSession.username).toLowerCase().trim();
      }
    } catch (_) {}
    try {
      const raw = localStorage.getItem("ovavat_profile_session_v1");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.username) return String(parsed.username).toLowerCase().trim();
      }
    } catch (_) {}
    return null;
  }

  function notifyUser(msg) {
    if (typeof window.showToast === "function") {
      window.showToast(msg);
    }
  }

  async function ensureServiceWorker() {
    if (!("serviceWorker" in navigator)) return null;
    if (swRegistration) return swRegistration;
    try {
      swRegistration = await navigator.serviceWorker.register("./sw.js", { scope: "./" });
      await navigator.serviceWorker.ready;
      return swRegistration;
    } catch (_) {
      return null;
    }
  }

  async function saveSubscriptionToSupabase(sub) {
    if (!sub || typeof SUPABASE_URL === "undefined" || typeof getSupabaseHeaders !== "function") {
      return false;
    }
    const json = sub.toJSON ? sub.toJSON() : {};
    const endpoint = sub.endpoint || json.endpoint;
    const p256dh = json.keys && json.keys.p256dh ? json.keys.p256dh : "";
    const auth = json.keys && json.keys.auth ? json.keys.auth : "";
    if (!endpoint || !p256dh || !auth) return false;

    const payload = {
      endpoint,
      p256dh,
      auth,
      username: getCurrentUsername(),
      user_agent: (navigator.userAgent || "").slice(0, 220),
      updated_at: new Date().toISOString()
    };

    try {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/push_subscriptions?on_conflict=endpoint`, {
        method: "POST",
        headers: getSupabaseHeaders({ Prefer: "resolution=merge-duplicates,return=minimal" }),
        body: JSON.stringify(payload)
      });
      return res.ok;
    } catch (_) {
      return false;
    }
  }

  async function deleteSubscriptionFromSupabase(endpoint) {
    if (!endpoint || typeof SUPABASE_URL === "undefined" || typeof getSupabaseHeaders !== "function") {
      return false;
    }
    try {
      const res = await fetch(
        `${SUPABASE_URL}/rest/v1/push_subscriptions?endpoint=eq.${encodeURIComponent(endpoint)}`,
        {
          method: "DELETE",
          headers: getSupabaseHeaders({ Prefer: "return=minimal" })
        }
      );
      return res.ok;
    } catch (_) {
      return false;
    }
  }

  async function getCurrentSubscription() {
    if (!isPushSupported()) return null;
    const reg = await ensureServiceWorker();
    if (!reg || !reg.pushManager) return null;
    try {
      return await reg.pushManager.getSubscription();
    } catch (_) {
      return null;
    }
  }

  async function syncSubscriptionWithAccount() {
    if (!isPushSupported() || Notification.permission !== "granted") {
      await updateProfilePushUI();
      return;
    }
    const sub = await getCurrentSubscription();
    if (sub) {
      await saveSubscriptionToSupabase(sub);
    }
    await updateProfilePushUI();
  }

  async function subscribeUser(fromPromptModal = false) {
    if (isBusy) return false;
    if (!isPushSupported()) {
      if (isIosDevice() && !isStandalonePwa()) {
        notifyUser("No iPhone, adicione o Ovavat à Tela de Início para receber notificações.");
      } else {
        notifyUser("Este navegador não suporta notificações push.");
      }
      return false;
    }

    isBusy = true;
    try {
      // Deve ser chamado diretamente dentro do evento de clique para o iOS/Android exibir o pop-up nativo do sistema
      const permission = await Notification.requestPermission();
      if (fromPromptModal) {
        try { localStorage.setItem(PROMPT_SEEN_KEY, "1"); } catch (_) {}
        document.getElementById("modal-push-prompt")?.classList.add("hidden");
      }

      if (permission !== "granted") {
        if (permission === "denied") {
          notifyUser("Notificações bloqueadas. Você pode liberar nas configurações do aparelho.");
        }
        await updateProfilePushUI();
        return false;
      }

      const reg = await ensureServiceWorker();
      if (!reg || !reg.pushManager) {
        notifyUser("Não foi possível registrar o serviço de notificações.");
        return false;
      }

      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY)
        });
      }

      const saved = await saveSubscriptionToSupabase(sub);
      await updateProfilePushUI();
      if (saved) {
        notifyUser("Notificações ativadas! 🔔");
      } else {
        notifyUser("Permissão concedida, mas houve erro ao salvar no servidor.");
      }
      return saved;
    } catch (_) {
      notifyUser("Erro ao ativar notificações neste aparelho.");
      return false;
    } finally {
      isBusy = false;
    }
  }

  async function unsubscribeUser() {
    if (isBusy) return false;
    isBusy = true;
    try {
      const sub = await getCurrentSubscription();
      if (sub) {
        const endpoint = sub.endpoint;
        await sub.unsubscribe();
        await deleteSubscriptionFromSupabase(endpoint);
      }
      await updateProfilePushUI();
      notifyUser("Notificações desativadas neste aparelho.");
      return true;
    } catch (_) {
      notifyUser("Não foi possível desativar agora.");
      return false;
    } finally {
      isBusy = false;
    }
  }

  async function updateProfilePushUI() {
    const section = document.getElementById("profile-push-section");
    const subEl = document.getElementById("profile-push-sub");
    const btnEl = document.getElementById("btn-profile-push-toggle");
    if (!section || !subEl || !btnEl) return;

    // Caso iOS fora da Tela de Início (Safari aba normal)
    if (isIosDevice() && !isStandalonePwa()) {
      subEl.textContent = "No iPhone, adicione à Tela de Início para ativar";
      btnEl.textContent = "Como ativar";
      btnEl.classList.remove("is-active");
      btnEl.disabled = false;
      btnEl.dataset.action = "ios-tip";
      return;
    }

    if (!isPushSupported()) {
      subEl.textContent = "Indisponível neste navegador";
      btnEl.textContent = "Indisponível";
      btnEl.classList.remove("is-active");
      btnEl.disabled = true;
      btnEl.dataset.action = "none";
      return;
    }

    if (Notification.permission === "denied") {
      subEl.textContent = "Bloqueadas nas configurações do navegador";
      btnEl.textContent = "Bloqueado";
      btnEl.classList.remove("is-active");
      btnEl.disabled = true;
      btnEl.dataset.action = "none";
      return;
    }

    const sub = Notification.permission === "granted" ? await getCurrentSubscription() : null;
    if (sub) {
      subEl.textContent = "Ativas • Lembrete de streak às 23h";
      btnEl.textContent = "Desativar";
      btnEl.classList.add("is-active");
      btnEl.disabled = false;
      btnEl.dataset.action = "disable";
    } else {
      subEl.textContent = "Lembrete de streak às 23h e avisos";
      btnEl.textContent = "Ativar";
      btnEl.classList.remove("is-active");
      btnEl.disabled = false;
      btnEl.dataset.action = "enable";
    }
  }

  function maybeShowMobilePostUpdatePrompt() {
    // Nunca exibir o prompt automático no PC!
    if (!isMobileDevice()) return;
    if (!isPushSupported()) return;
    if (Notification.permission !== "default") return;

    let alreadyPrompted = false;
    try {
      alreadyPrompted = localStorage.getItem(PROMPT_SEEN_KEY) === "1";
    } catch (_) {}
    if (alreadyPrompted) return;

    // Não sobrepõe modais críticos (ex: Wrapped 2026, Intro de Ano Novo ou Instalar PWA)
    const wrappedModal = document.getElementById("modal-wrapped-2026");
    const nyIntro = document.getElementById("newyear-intro-overlay");
    const pwaModal = document.getElementById("modal-pwa-install");
    if (wrappedModal && !wrappedModal.classList.contains("hidden")) return;
    if (nyIntro && !nyIntro.classList.contains("hidden")) return;
    if (pwaModal && !pwaModal.classList.contains("hidden")) return;

    setTimeout(() => {
      if (Notification.permission !== "default") return;
      if (wrappedModal && !wrappedModal.classList.contains("hidden")) return;
      if (pwaModal && !pwaModal.classList.contains("hidden")) return;
      document.getElementById("modal-push-prompt")?.classList.remove("hidden");
    }, 900);
  }

  async function initPushModule() {
    if (isPushSupported()) {
      await ensureServiceWorker();
      if (Notification.permission === "granted") {
        syncSubscriptionWithAccount();
      }
    }

    document.getElementById("btn-profile-push-toggle")?.addEventListener("click", async e => {
      const action = e.currentTarget.dataset.action;
      if (action === "enable") {
        await subscribeUser(false);
      } else if (action === "disable") {
        await unsubscribeUser();
      } else if (action === "ios-tip") {
        notifyUser("Toque em Compartilhar (⎋) → Adicionar à Tela de Início no Safari.");
      }
    });

    document.getElementById("btn-push-prompt-allow")?.addEventListener("click", async () => {
      await subscribeUser(true);
    });

    document.getElementById("btn-push-prompt-dismiss")?.addEventListener("click", () => {
      try { localStorage.setItem(PROMPT_SEEN_KEY, "1"); } catch (_) {}
      document.getElementById("modal-push-prompt")?.classList.add("hidden");
    });

    document.getElementById("modal-push-prompt")?.addEventListener("click", e => {
      if (e.target === e.currentTarget) {
        try { localStorage.setItem(PROMPT_SEEN_KEY, "1"); } catch (_) {}
        e.currentTarget.classList.add("hidden");
      }
    });

    await updateProfilePushUI();
    maybeShowMobilePostUpdatePrompt();
  }

  window.OvavatPush = {
    init: initPushModule,
    syncAccount: syncSubscriptionWithAccount,
    refreshUI: updateProfilePushUI
  };
})();
