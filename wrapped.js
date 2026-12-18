// ============================================================================
// CINEMINHA DO OVAVAT • WRAPPED 2026
// Liberação automática a partir de 17/12/2026 às 23:30 BRT (usuários logados)
// ============================================================================

(function () {
  const WRAPPED_START_TS = Date.parse("2026-12-17T23:30:00-03:00");
  const WRAPPED_AUTO_POPUP_ENABLED = false;
  const TARGET_YEAR = 2026;
  const STORY_DURATION_MS = 20000;
  const TOTAL_SLIDES = 9; // 8 slides + Slide 9 (Replay / Sair / Dica da logo)
  const SHEET_ID = "1tc1H0_WYPXklo5YnFsU8CJ9trZKHK9Yd6oJnDHWZUFE";
  const GVIZ_JSONP_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:json;responseHandler:__ovavatWrappedSheetCb`;
  const SEEN_STORAGE_PREFIX = "ovavat_wrapped_2026_seen_v1_";

  // Mapeamento exato das contas cadastradas no Supabase -> autor na planilha de 2026
  const USERNAME_TO_AUTHOR = {
    ghostabo: "Gustavo",
    saguboy: "Jacom",
    fruet: "Fruet",
    raio: "Raio",
    luisgudias: "Kobas",
    derp: "Derp",
    tom: "Tom",
    geizu: "Geizu",
    lupin: "Geizu",
    gio: "Gio"
  };

  const STOPWORDS = new Set([
    "de","do","da","dos","das","em","no","na","nos","nas","por","para","pra","pro","com","sem","sob","sobre",
    "um","uma","uns","umas","o","a","os","as","ao","aos","à","às","que","quem","qual","quais","onde","quando",
    "como","porque","pq","pois","mas","porém","porem","então","entao","nem","ou","se","já","ja","mais","menos",
    "muito","muita","muitos","muitas","pouco","tudo","todo","toda","todos","todas","nada","algo","isso","isto",
    "aquilo","esse","essa","esses","essas","este","esta","estes","estas","ele","ela","eles","elas","eu","tu",
    "você","voce","vocês","voces","nós","nos","me","te","lhe","meu","minha","meus","minhas","seu","sua","seus",
    "suas","nosso","nossa","não","nao","sim","ser","ter","estar","ir","vai","vou","foi","era","são","sao","tem",
    "tinha","tava","estava","fica","ficou","fez","fazer","faz","dar","deu","ver","vi","viu","filme","filmes",
    "aqui","ali","lá","la","até","ate","bem","mal","só","so","também","tambem","ainda","mesmo","mesma","entre",
    "depois","antes","agora","sempre","nunca","tipo","coisa","coisas","gente","cara","acho","achei","parece",
    "pelo","pela","pelos","pelas","num","numa","uns","umas","dessa","desse","disso","nesse","nessa","nisso",
    "dela","dele","deles","delas","cada","outro","outra","outros","outras","tão","tao","assim","sei","tá","ta",
    "né","ne","q","n","mt","mto","vc","tb","tbm","eh","é","e","éh","ter","seria",
    "podia","pode","quase","meio","meia","vez","vezes","parte","cena","cenas","final","começo","historia","história"
  ]);

  const SLIDE_THEMES = [
    { bg: "linear-gradient(155deg, #4b1263 0%, #1c0829 54%, #090411 100%)", ra: "#bf4ad4", rb: "#7e22ce" },
    { bg: "linear-gradient(155deg, #2d1259 0%, #140826 54%, #080412 100%)", ra: "#ad39c2", rb: "#64d2ff" },
    { bg: "linear-gradient(155deg, #52290a 0%, #240c29 56%, #0b0410 100%)", ra: "#ffd60a", rb: "#bf4ad4" },
    { bg: "linear-gradient(155deg, #5e0c26 0%, #230614 56%, #0b0309 100%)", ra: "#ff453a", rb: "#ad39c2" },
    { bg: "linear-gradient(155deg, #61124f 0%, #210826 56%, #0a0411 100%)", ra: "#ff375f", rb: "#bf4ad4" },
    { bg: "linear-gradient(155deg, #4f1266 0%, #170e33 56%, #080616 100%)", ra: "#e879f9", rb: "#64d2ff" },
    { bg: "linear-gradient(155deg, #321054 0%, #101d2b 56%, #070b12 100%)", ra: "#bf4ad4", rb: "#30d158" },
    { bg: "linear-gradient(155deg, #52146b 0%, #1e082b 54%, #090411 100%)", ra: "#d946ef", rb: "#ad39c2" },
    { bg: "linear-gradient(155deg, #4b1263 0%, #1b0728 54%, #090411 100%)", ra: "#bf4ad4", rb: "#ffd60a" }
  ];

  const WRAPPED_THEME_AUDIO_SRC = "assets/wrapped-theme.mp3";

  const wState = {
    isOpen: false,
    groupStats: null,
    loadingPromise: null,
    activeUser: null,
    activeReport: null,
    slideIndex: 0,
    cachedBestPosterImg: null,
    timerRafId: null,
    slideElapsedMs: 0,
    lastTickTs: 0,
    isManuallyPaused: false,
    isHoldPaused: false,
    isMuted: false,
    audioEl: null,
    interactionsBound: false
  };

  function getWrappedAudio() {
    if (!wState.audioEl) {
      const audio = new Audio(WRAPPED_THEME_AUDIO_SRC);
      audio.loop = true;
      audio.preload = "auto";
      audio.volume = 0.72;
      wState.audioEl = audio;
    }
    return wState.audioEl;
  }

  function startWrappedMusic(restart = true) {
    try {
      const audio = getWrappedAudio();
      if (restart) {
        audio.currentTime = 0;
      }
      audio.muted = wState.isMuted;
      const p = audio.play();
      if (p && typeof p.catch === "function") {
        p.catch(() => {});
      }
    } catch (_) {}
  }

  function pauseWrappedMusic() {
    try {
      if (wState.audioEl && !wState.audioEl.paused) {
        wState.audioEl.pause();
      }
    } catch (_) {}
  }

  function stopWrappedMusic() {
    try {
      if (wState.audioEl) {
        wState.audioEl.pause();
        wState.audioEl.currentTime = 0;
      }
    } catch (_) {}
  }

  function syncMuteUI() {
    document.getElementById("ovw-icon-sound-on")?.classList.toggle("hidden", wState.isMuted);
    document.getElementById("ovw-icon-sound-off")?.classList.toggle("hidden", !wState.isMuted);
    const btn = document.getElementById("ovw-btn-mute");
    if (btn) btn.setAttribute("aria-label", wState.isMuted ? "Ativar som" : "Silenciar som");
    if (wState.audioEl) {
      wState.audioEl.muted = wState.isMuted;
    }
  }

  // ==================== HELPERS ====================
  function esc(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function normMovie(rawTitle) {
    if (typeof window.normalizeCanonicalMovieTitle === "function") {
      return window.normalizeCanonicalMovieTitle(rawTitle);
    }
    const clean = String(rawTitle || "").trim();
    if (clean === "A Herança (2024)") return "A Herança";
    if (clean === "Casa Grande (2014)") return "Casa Grande";
    return clean;
  }

  function normAuthor(rawAuthor) {
    if (!rawAuthor) return null;
    if (typeof window.normalizeSheetAuthorToVoter === "function") {
      const mapped = window.normalizeSheetAuthorToVoter(rawAuthor);
      if (mapped) return mapped;
    }
    const s = String(rawAuthor)
      .replace(/\s*\(\s*letterboxd\s*\)\s*/gi, "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
    if (!s || s === "outre" || s === "letterboxd") return null;
    if (USERNAME_TO_AUTHOR[s]) return USERNAME_TO_AUTHOR[s];
    if (s === "kobas" || s === "luis gustavo") return "Kobas";
    if (s.includes("fruet")) return "Fruet";
    if (s.includes("geizu") || s.includes("geizer") || s.includes("lupin")) return "Geizu";
    if (s === "[gio]" || s === "gio") return "Gio";
    if (s === "derp" || s === "dep" || s === "dero") return "Derp";
    if (s === "tom" || s === "tom maia" || s.startsWith("tom ")) return "Tom";
    if (!s.includes("vitor") && s.includes("jacom")) return "Jacom";
    if (s.includes("gustav")) return "Gustavo";
    if (s.includes("raio") || s.includes("gabriel vaz")) return "Raio";
    return null;
  }

  function parseBrDateTimeMs(dateFormatted) {
    if (!dateFormatted) return 0;
    const m = String(dateFormatted).match(/(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
    if (!m) return 0;
    const [, dd, mm, yyyy, hh = "0", min = "0", ss = "0"] = m;
    return Date.UTC(Number(yyyy), Number(mm) - 1, Number(dd), Number(hh) + 3, Number(min), Number(ss));
  }

  function parseBrShortDate(dateFormatted) {
    const m = String(dateFormatted || "").match(/(\d{2})\/(\d{2})\/(\d{4})/);
    return m ? `${m[1]}/${m[2]}` : "";
  }

  function fmtNum(n, digits = 1) {
    return Number(n || 0).toFixed(digits).replace(".", ",");
  }

  function avg(arr) {
    return arr.length ? arr.reduce((s, v) => s + v, 0) / arr.length : 0;
  }

  function notify(msg) {
    if (typeof window.showToast === "function") {
      window.showToast(msg);
    }
  }

  // ==================== VERIFICAÇÃO DE DATA & USUÁRIO LOGADO ====================
  function getTodayIsoLocal() {
    if (typeof window.getBrazilDateParts === "function") {
      return window.getBrazilDateParts().iso;
    }
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function isWrappedSeasonActive() {
    return Date.now() >= WRAPPED_START_TS;
  }

  function getActiveProfileSession() {
    try {
      if (typeof state !== "undefined" && state.profileSession && state.profileSession.username) {
        return state.profileSession;
      }
    } catch (_) {}
    try {
      const raw = localStorage.getItem("ovavat_profile_session_v1");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.username) return parsed;
      }
    } catch (_) {}
    return null;
  }

  function resolveLoggedInWrappedContext() {
    const session = getActiveProfileSession();
    if (!session || !session.username) {
      return null;
    }

    const uname = String(session.username).toLowerCase().trim();
    let author = USERNAME_TO_AUTHOR[uname] || null;

    if (!author) {
      try {
        if (typeof getStats === "function") {
          const st = getStats();
          if (st && st.formVoterPicked && st.formVoterPicked !== "Outre") {
            author = normAuthor(st.formVoterPicked);
          }
        }
      } catch (_) {}
    }
    if (!author && session.displayName) {
      author = normAuthor(session.displayName);
    }
    if (!author) {
      author = normAuthor(uname);
    }

    if (!author) return null;
    return { author, username: uname };
  }

  function hasSeenWrapped(username) {
    try {
      if (localStorage.getItem(SEEN_STORAGE_PREFIX + username) === "1") {
        return true;
      }
    } catch (_) {}
    return false;
  }

  function markWrappedSeen(username) {
    if (!username) return;
    try {
      localStorage.setItem(SEEN_STORAGE_PREFIX + username, "1");
    } catch (_) {}
  }

  // ==================== LEITURA DA PLANILHA 2026 ====================
  function parseGvizTable(table) {
    const rows = (table && table.rows) || [];
    const entries = [];
    const movieFirstTs = new Map();

    for (let i = 0; i < rows.length; i++) {
      const c = rows[i] && rows[i].c ? rows[i].c : [];
      const dateStr = c[0] ? (c[0].f || String(c[0].v || "")) : "";
      if (!dateStr.includes(`/${TARGET_YEAR}`)) continue;

      const movie = c[1] && c[1].v != null ? normMovie(c[1].v) : "";
      const rawAuthor = c[3] && c[3].v != null ? String(c[3].v).trim() : "";
      const author = normAuthor(rawAuthor);
      if (!movie || !author) continue;

      const nota = c[2] && c[2].v != null ? Number(String(c[2].v).replace(",", ".")) : null;
      const riso = c[4] && c[4].v != null ? Number(String(c[4].v).replace(",", ".")) : null;
      const lacre = c[5] && c[5].v != null ? Number(String(c[5].v).replace(",", ".")) : null;
      const review = c[6] && c[6].v != null ? String(c[6].v).trim() : "";

      if (nota == null || Number.isNaN(nota)) continue;
      const ts = parseBrDateTimeMs(dateStr);

      if (!movieFirstTs.has(movie) || ts < movieFirstTs.get(movie)) {
        movieFirstTs.set(movie, ts);
      }

      entries.push({
        id: i,
        dateStr,
        shortDate: parseBrShortDate(dateStr),
        ts,
        movie,
        author,
        nota: Math.min(10, Math.max(0, nota)),
        riso: riso != null && !Number.isNaN(riso) ? Math.min(10, Math.max(0, riso)) : null,
        lacre: lacre != null && !Number.isNaN(lacre) ? Math.min(10, Math.max(0, lacre)) : null,
        review
      });
    }

    entries.sort((a, b) => a.ts - b.ts);
    const movies = Array.from(movieFirstTs.entries())
      .sort((a, b) => a[1] - b[1])
      .map(([m]) => m);

    return { entries, movies };
  }

  function fetchSheetViaJsonp(timeoutMs = 9000) {
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      let settled = false;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        script.remove();
        reject(new Error("Timeout JSONP Wrapped"));
      }, timeoutMs);

      window.__ovavatWrappedSheetCb = function (res) {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        script.remove();
        if (res && res.status === "ok" && res.table) {
          resolve(parseGvizTable(res.table));
        } else {
          reject(new Error("Resposta inválida"));
        }
      };

      script.onerror = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        script.remove();
        reject(new Error("Erro de rede JSONP"));
      };

      script.src = `${GVIZ_JSONP_URL}&_t=${Date.now()}`;
      document.head.appendChild(script);
    });
  }

  async function ensureWrappedDatasetLoaded() {
    if (wState.groupStats) return wState.groupStats;
    if (wState.loadingPromise) return wState.loadingPromise;

    wState.loadingPromise = (async () => {
      let data;
      try {
        const res = await fetch(`https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:json&_t=${Date.now()}`);
        if (!res.ok) throw new Error("HTTP " + res.status);
        const txt = await res.text();
        const start = txt.indexOf("{");
        const end = txt.lastIndexOf("}");
        const json = JSON.parse(txt.slice(start, end + 1));
        data = parseGvizTable(json.table);
      } catch (_) {
        data = await fetchSheetViaJsonp();
      }
      wState.groupStats = computeAllAnalytics(data.entries, data.movies);
      return wState.groupStats;
    })();

    try {
      return await wState.loadingPromise;
    } finally {
      wState.loadingPromise = null;
    }
  }

  // ==================== POSTERS ====================
  async function getPosterUrl(movieTitle) {
    if (!movieTitle) return "assets/icon.jpg";
    if (window.OVAVAT_POSTERS && window.OVAVAT_POSTERS[movieTitle]) {
      return window.OVAVAT_POSTERS[movieTitle];
    }
    if (typeof window.resolveMoviePoster === "function") {
      try {
        const url = await window.resolveMoviePoster(movieTitle);
        if (url) return url;
      } catch (_) {}
    }
    return "assets/icon.jpg";
  }

  async function loadCorsSafeImage(url) {
    if (!url || url === "assets/icon.jpg") return null;
    const cleanNoProto = url.replace(/^https?:\/\//, "");
    const candidates = [
      `https://wsrv.nl/?url=${encodeURIComponent(cleanNoProto)}&w=500&output=png`,
      url
    ];
    for (const src of candidates) {
      try {
        const img = await new Promise((resolve, reject) => {
          const im = new Image();
          im.crossOrigin = "anonymous";
          im.onload = () => resolve(im);
          im.onerror = reject;
          im.src = src;
        });
        return img;
      } catch (_) {}
    }
    return null;
  }

  // ==================== ANALYTICS 2026 ====================
  function computeAllAnalytics(entries, movies) {
    const groupAvgNota = avg(entries.map(e => e.nota));
    const groupAvgRiso = avg(entries.filter(e => e.riso != null).map(e => e.riso));
    const groupAvgLacre = avg(entries.filter(e => e.lacre != null).map(e => e.lacre));

    const byMovie = new Map();
    const byUser = new Map();
    for (const e of entries) {
      if (!byMovie.has(e.movie)) byMovie.set(e.movie, []);
      byMovie.get(e.movie).push(e);

      if (!byUser.has(e.author)) byUser.set(e.author, []);
      byUser.get(e.author).push(e);
    }

    return {
      totalMovies: movies.length,
      totalReviews: entries.length,
      groupAvgNota,
      groupAvgRiso,
      groupAvgLacre,
      byMovie,
      byUser
    };
  }

  function buildUserReport(user) {
    const g = wState.groupStats;
    const list = (g.byUser.get(user) || []).slice().sort((a, b) => a.ts - b.ts);
    if (!list.length) return null;

    const totalMovies = g.totalMovies;
    const attendancePct = totalMovies ? Math.round((list.length / totalMovies) * 100) : 0;

    const avgNota = avg(list.map(e => e.nota));
    const risoEntries = list.filter(e => e.riso != null);
    const lacreEntries = list.filter(e => e.lacre != null);
    const avgRiso = avg(risoEntries.map(e => e.riso));
    const avgLacre = avg(lacreEntries.map(e => e.lacre));

    const topRisoEntry = [...risoEntries].sort((a, b) => b.riso - a.riso || b.nota - a.nota)[0] || null;
    const topLacreEntry = [...lacreEntries].sort((a, b) => b.lacre - a.lacre || b.nota - a.nota)[0] || null;

    const byBest = [...list].sort((a, b) => {
      if (b.nota !== a.nota) return b.nota - a.nota;
      const revA = a.review ? 1 : 0, revB = b.review ? 1 : 0;
      if (revB !== revA) return revB - revA;
      return (b.riso || 0) - (a.riso || 0);
    });
    const bestMovie = byBest[0];
    const bestRunners = byBest.slice(1, 4);

    const byWorst = [...list].sort((a, b) => {
      if (a.nota !== b.nota) return a.nota - b.nota;
      const revA = a.review ? 1 : 0, revB = b.review ? 1 : 0;
      if (revB !== revA) return revB - revA;
      return (a.riso || 0) - (b.riso || 0);
    });
    const worstMovie = byWorst[0];
    const worstRunners = byWorst.slice(1, 3);

    let unpopular = null;
    for (const e of list) {
      const others = (g.byMovie.get(e.movie) || []).filter(o => o.author !== user);
      if (!others.length) continue;
      const othersAvg = avg(others.map(o => o.nota));
      const delta = e.nota - othersAvg;
      const absDelta = Math.abs(delta);
      if (!unpopular || absDelta > unpopular.absDelta) {
        unpopular = { entry: e, othersAvg, delta, absDelta };
      }
    }

    const userMap = new Map(list.map(e => [e.movie, e]));
    const peers = [];
    for (const [otherUser, otherList] of g.byUser.entries()) {
      if (otherUser === user) continue;
      const shared = [];
      for (const oe of otherList) {
        const me = userMap.get(oe.movie);
        if (me) {
          shared.push({
            movie: oe.movie,
            myNota: me.nota,
            otherNota: oe.nota,
            diff: Math.abs(me.nota - oe.nota)
          });
        }
      }
      if (!shared.length) continue;
      const mae = avg(shared.map(s => s.diff));
      const similarity = Math.max(0, Math.min(100, Math.round((1 - mae / 10) * 100)));
      const bestAgree = [...shared].sort((a, b) => a.diff - b.diff || (b.myNota + b.otherNota) - (a.myNota + a.otherNota))[0];
      const biggestClash = [...shared].sort((a, b) => b.diff - a.diff)[0];
      peers.push({ otherUser, sharedCount: shared.length, mae, similarity, bestAgree, biggestClash });
    }

    const validPeers = peers.filter(p => p.sharedCount >= 5);
    const peerPool = validPeers.length >= 2 ? validPeers : peers;
    const soulmate = [...peerPool].sort((a, b) => a.mae - b.mae || b.sharedCount - a.sharedCount)[0] || null;
    const nemesis = [...peerPool].sort((a, b) => b.mae - a.mae || b.sharedCount - a.sharedCount)[0] || null;

    const reviewedEntries = list.filter(e => e.review && e.review.trim().length > 0);
    let totalWords = 0;
    let longestReviewEntry = null;
    let longestWords = 0;
    const wordFreq = new Map();

    for (const e of reviewedEntries) {
      const words = e.review.split(/\s+/).filter(Boolean);
      totalWords += words.length;
      if (words.length > longestWords) {
        longestWords = words.length;
        longestReviewEntry = e;
      }
      const tokens = e.review
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\s'-]/gu, " ")
        .split(/\s+/)
        .filter(Boolean);

      for (const t of tokens) {
        if (t.length < 3 || /^\d+$/.test(t) || STOPWORDS.has(t)) continue;
        wordFreq.set(t, (wordFreq.get(t) || 0) + 1);
      }
    }

    const avgWords = reviewedEntries.length ? totalWords / reviewedEntries.length : 0;
    const topWords = Array.from(wordFreq.entries())
      .filter(([, count]) => count >= 2)
      .sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)
      .slice(0, 5);

    const notaDiff = avgNota - g.groupAvgNota;
    let criticProfile;
    if (notaDiff >= 0.45) {
      criticProfile = {
        badge: "💖 Crítico Coração Mole",
        desc: `Suas notas ficaram ${fmtNum(notaDiff)} acima da média do grupo (${fmtNum(g.groupAvgNota)}). Você enxerga charme onde a galera só vê desgraça.`
      };
    } else if (notaDiff <= -0.45) {
      criticProfile = {
        badge: "🧐 Crítico Exigente",
        desc: `Suas notas ficaram ${fmtNum(Math.abs(notaDiff))} abaixo da média da turma (${fmtNum(g.groupAvgNota)}). Sua régua é alta — nota boa contigo vale ouro.`
      };
    } else {
      criticProfile = {
        badge: "⚖️ Crítico Equilibrado",
        desc: `Sua média (${fmtNum(avgNota)}) andou colada na do grupo (${fmtNum(g.groupAvgNota)}). Você é o termômetro oficial do Cineminha: justo sem perder a mão.`
      };
    }

    let writerProfile;
    if (avgWords >= 16) {
      writerProfile = {
        badge: "📜 Crítico de Textão",
        desc: `Com média de ${fmtNum(avgWords)} palavras por crítica, você transforma cada Cineminha numa coluna completa de cinema.`
      };
    } else if (avgWords >= 8) {
      writerProfile = {
        badge: "✍️ Equilibrado nas Palavras",
        desc: `Média de ${fmtNum(avgWords)} palavras por crítica — o tamanho ideal pra soltar uma piada certeira e dar o veredito sem enrolar.`
      };
    } else {
      writerProfile = {
        badge: "⚡ Poeta Minimalista",
        desc: `Média de apenas ${fmtNum(avgWords)} palavras por crítica! Pra quê escrever um TCC quando poucas palavras cirúrgicas já dizem tudo?`
      };
    }

    return {
      user,
      count: list.length,
      totalMovies,
      attendancePct,
      firstEntry: list[0],
      lastEntry: list[list.length - 1],
      avgNota,
      avgRiso,
      avgLacre,
      topRisoEntry,
      topLacreEntry,
      bestMovie,
      bestRunners,
      worstMovie,
      worstRunners,
      unpopular,
      soulmate,
      nemesis,
      totalWords,
      avgWords,
      longestReviewEntry,
      longestWords,
      topWords,
      criticProfile,
      writerProfile
    };
  }

  // ==================== CARD FINAL (CANVAS = PNG 100% IDÊNTICO) ====================
  function drawFinalWrappedCard(canvas, r, posterImg) {
    if (!canvas || !r) return;
    const W = 1080, H = 1520;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");

    function roundRect(x, y, w, h, rad) {
      ctx.beginPath();
      ctx.moveTo(x + rad, y);
      ctx.arcTo(x + w, y, x + w, y + h, rad);
      ctx.arcTo(x + w, y + h, x, y + h, rad);
      ctx.arcTo(x, y + h, x, y, rad);
      ctx.arcTo(x, y, x + w, y, rad);
      ctx.closePath();
    }

    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, "#4b1263");
    bg.addColorStop(0.45, "#1b0829");
    bg.addColorStop(1, "#0b0412");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const g1 = ctx.createRadialGradient(930, 140, 20, 930, 140, 520);
    g1.addColorStop(0, "rgba(191, 74, 212, 0.56)");
    g1.addColorStop(1, "rgba(191, 74, 212, 0)");
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, W, H);

    const g2 = ctx.createRadialGradient(110, 1420, 20, 110, 1420, 480);
    g2.addColorStop(0, "rgba(173, 57, 194, 0.36)");
    g2.addColorStop(1, "rgba(173, 57, 194, 0)");
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.strokeStyle = "rgba(233, 168, 247, 0.08)";
    ctx.lineWidth = 42;
    ctx.beginPath();
    ctx.arc(980, 70, 250, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "rgba(191, 74, 212, 0.09)";
    ctx.lineWidth = 30;
    ctx.beginPath();
    ctx.arc(60, 1460, 220, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = "rgba(255, 255, 255, 0.025)";
    ctx.translate(W / 2, 340);
    ctx.rotate(-0.14);
    ctx.fillRect(-700, -90, 1400, 180);
    ctx.restore();

    ctx.fillStyle = "#e9a8f7";
    ctx.font = '800 28px "Bricolage Grotesque", "Inter", sans-serif';
    ctx.fillText("🍿 CINEMINHA DO OVAVAT • WRAPPED 2026", 68, 98);

    const posterX = 68, posterY = 140, posterW = 246, posterH = 368;
    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
    ctx.shadowBlur = 32;
    ctx.shadowOffsetY = 16;
    roundRect(posterX, posterY, posterW, posterH, 26);
    ctx.fillStyle = "#230b36";
    ctx.fill();
    ctx.restore();

    ctx.save();
    roundRect(posterX, posterY, posterW, posterH, 26);
    ctx.clip();

    if (posterImg) {
      const imgRatio = posterImg.width / posterImg.height;
      const boxRatio = posterW / posterH;
      let dw = posterW, dh = posterH, dx = posterX, dy = posterY;
      if (imgRatio > boxRatio) {
        dh = posterH;
        dw = dh * imgRatio;
        dx = posterX - (dw - posterW) / 2;
      } else {
        dw = posterW;
        dh = dw / imgRatio;
        dy = posterY - (dh - posterH) / 2;
      }
      ctx.drawImage(posterImg, dx, dy, dw, dh);
    } else {
      const fb = ctx.createLinearGradient(posterX, posterY, posterX + posterW, posterY + posterH);
      fb.addColorStop(0, "#4b1263");
      fb.addColorStop(1, "#1e082b");
      ctx.fillStyle = fb;
      ctx.fillRect(posterX, posterY, posterW, posterH);
      ctx.fillStyle = "#e9a8f7";
      ctx.font = '800 30px "Bricolage Grotesque", sans-serif';
      ctx.textAlign = "center";
      ctx.fillText("🏆 #1", posterX + posterW / 2, posterY + posterH / 2);
      ctx.textAlign = "left";
    }

    roundRect(posterX + 16, posterY + posterH - 52, posterW - 32, 36, 12);
    ctx.fillStyle = "rgba(12, 5, 20, 0.86)";
    ctx.fill();
    ctx.fillStyle = "#FFD60A";
    ctx.font = '800 19px "Bricolage Grotesque", "Inter", sans-serif';
    ctx.textAlign = "center";
    ctx.fillText("🏆 #1 DO ANO", posterX + posterW / 2, posterY + posterH - 27);
    ctx.textAlign = "left";
    ctx.restore();

    roundRect(posterX, posterY, posterW, posterH, 26);
    ctx.strokeStyle = "rgba(233, 168, 247, 0.45)";
    ctx.lineWidth = 3;
    ctx.stroke();

    // Nome + Tipo de Crítico + Tipo de Reviewer (empilhados, sem explicação)
    const tx = posterX + posterW + 38;
    const tMaxW = W - tx - 68;

    ctx.fillStyle = "#FFFFFF";
    ctx.font = '800 90px "Bricolage Grotesque", "Inter", sans-serif';
    ctx.fillText(r.user, tx, posterY + 124);

    const criticTxt = r.criticProfile.badge;
    ctx.font = '700 30px "Bricolage Grotesque", "Inter", sans-serif';
    const pill1W = Math.min(tMaxW, ctx.measureText(criticTxt).width + 52);
    const pill1Y = posterY + 162;
    const pill1Grad = ctx.createLinearGradient(tx, pill1Y, tx + pill1W, pill1Y + 62);
    pill1Grad.addColorStop(0, "#ad39c2");
    pill1Grad.addColorStop(1, "#d946ef");
    roundRect(tx, pill1Y, pill1W, 62, 31);
    ctx.fillStyle = pill1Grad;
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.28)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#FFFFFF";
    ctx.fillText(criticTxt, tx + 26, pill1Y + 42);

    const writerTxt = r.writerProfile.badge;
    ctx.font = '700 30px "Bricolage Grotesque", "Inter", sans-serif';
    const pill2W = Math.min(tMaxW, ctx.measureText(writerTxt).width + 52);
    const pill2Y = pill1Y + 80;
    roundRect(tx, pill2Y, pill2W, 62, 31);
    ctx.fillStyle = "rgba(191, 74, 212, 0.24)";
    ctx.fill();
    ctx.strokeStyle = "rgba(233, 168, 247, 0.48)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#F5F2F8";
    ctx.fillText(writerTxt, tx + 26, pill2Y + 42);

    ctx.fillStyle = "rgba(233, 168, 247, 0.72)";
    ctx.font = '700 23px "Bricolage Grotesque", "Inter", sans-serif';
    ctx.fillText("PRESENÇA & MÉDIAS DE 2026", 68, 578);

    const kpis = [
      { v: `${r.count}/${r.totalMovies}`, l: "FILMES", c: "#FFFFFF" },
      { v: fmtNum(r.avgNota), l: "⭐ NOTA", c: "#FFD60A" },
      { v: fmtNum(r.avgRiso), l: "😂 RISO", c: "#64D2FF" },
      { v: fmtNum(r.avgLacre), l: "🏳️‍🌈 LACRE", c: "#e9a8f7" }
    ];
    const boxW = 221, boxGap = 20, kpiY = 602;
    kpis.forEach((k, i) => {
      const bx = 68 + i * (boxW + boxGap);
      roundRect(bx, kpiY, boxW, 158, 28);
      ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
      ctx.fill();
      ctx.strokeStyle = "rgba(191, 74, 212, 0.36)";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.fillStyle = k.c;
      ctx.font = '800 54px "Bricolage Grotesque", "Inter", sans-serif';
      ctx.fillText(k.v, bx + boxW / 2, kpiY + 86);

      ctx.fillStyle = "rgba(245, 242, 248, 0.76)";
      ctx.font = '700 21px "Inter", -apple-system, sans-serif';
      ctx.fillText(k.l, bx + boxW / 2, kpiY + 130);
    });
    ctx.textAlign = "left";

    ctx.fillStyle = "rgba(233, 168, 247, 0.72)";
    ctx.font = '700 23px "Bricolage Grotesque", "Inter", sans-serif';
    ctx.fillText("DESTAQUES DO ANO", 68, 824);

    const rows = [
      { k: "🏆 Melhor do Ano", v: `${r.bestMovie?.movie || "—"} (${r.bestMovie?.nota}/10)` },
      { k: "💀 Trauma do Ano", v: `${r.worstMovie?.movie || "—"} (${r.worstMovie?.nota}/10)` },
      r.unpopular ? { k: "🤯 Mais Impopular", v: `${r.unpopular.entry.movie} (${r.unpopular.entry.nota} vs ${fmtNum(r.unpopular.othersAvg)})` } : null,
      r.soulmate ? { k: "💘 Alma Gêmea", v: `${r.soulmate.otherUser} (${r.soulmate.similarity}% sintonia)` } : null,
      r.nemesis ? { k: "⚔️ Arqui-inimigo", v: `${r.nemesis.otherUser} (${100 - r.nemesis.similarity}% desacordo)` } : null
    ].filter(Boolean);

    let ry = 850;
    for (const row of rows) {
      roundRect(68, ry, W - 136, 108, 24);
      ctx.fillStyle = "rgba(12, 5, 20, 0.52)";
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.12)";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = "rgba(245, 242, 248, 0.72)";
      ctx.font = '600 27px "Inter", -apple-system, sans-serif';
      ctx.fillText(row.k, 100, ry + 64);

      ctx.textAlign = "right";
      ctx.fillStyle = "#FFFFFF";
      ctx.font = '700 30px "Bricolage Grotesque", "Inter", sans-serif';
      let valTxt = row.v;
      while (ctx.measureText(valTxt).width > 540 && valTxt.length > 12) {
        valTxt = valTxt.slice(0, -2) + "…";
      }
      ctx.fillText(valTxt, W - 100, ry + 65);
      ctx.textAlign = "left";
      ry += 124;
    }
  }

  async function refreshFinalCardCanvas() {
    const canvas = document.getElementById("ovw-final-canvas");
    const r = wState.activeReport;
    if (!canvas || !r) return;

    try {
      await Promise.all([
        document.fonts.load('800 90px "Bricolage Grotesque"'),
        document.fonts.load('700 30px "Bricolage Grotesque"'),
        document.fonts.load('600 27px "Inter"'),
        document.fonts.ready
      ]);
    } catch (_) {}

    drawFinalWrappedCard(canvas, r, wState.cachedBestPosterImg);

    if (!wState.cachedBestPosterImg && r.bestMovie) {
      const posterUrl = await getPosterUrl(r.bestMovie.movie);
      const loadedImg = await loadCorsSafeImage(posterUrl);
      if (loadedImg) {
        wState.cachedBestPosterImg = loadedImg;
        const liveCanvas = document.getElementById("ovw-final-canvas");
        if (liveCanvas) {
          drawFinalWrappedCard(liveCanvas, r, loadedImg);
        }
      }
    }
  }

  // ==================== TIMER & PAUSA ====================
  function isEffectivelyPaused() {
    return wState.isManuallyPaused || wState.isHoldPaused;
  }

  function syncPauseUI() {
    const paused = isEffectivelyPaused();
    const screen = document.getElementById("ovw-story-screen");
    screen?.classList.toggle("is-paused", paused);
    document.getElementById("ovw-icon-pause")?.classList.toggle("hidden", paused);
    document.getElementById("ovw-icon-play")?.classList.toggle("hidden", !paused);
    const btn = document.getElementById("ovw-btn-pause");
    if (btn) btn.setAttribute("aria-label", paused ? "Retomar story" : "Pausar story");

    if (wState.isOpen) {
      if (paused) pauseWrappedMusic();
      else startWrappedMusic(false);
    }
  }

  function stopStoryTimer() {
    if (wState.timerRafId) {
      cancelAnimationFrame(wState.timerRafId);
      wState.timerRafId = null;
    }
  }

  function updateProgressBars(ratio) {
    for (let i = 0; i < TOTAL_SLIDES; i++) {
      const fill = document.getElementById(`ovw-prog-fill-${i}`);
      if (!fill) continue;
      if (i < wState.slideIndex) {
        fill.style.width = "100%";
      } else if (i === wState.slideIndex) {
        fill.style.width = `${Math.min(100, Math.max(0, ratio * 100))}%`;
      } else {
        fill.style.width = "0%";
      }
    }
  }

  function startStoryTimer() {
    stopStoryTimer();
    wState.slideElapsedMs = 0;
    wState.lastTickTs = performance.now();
    updateProgressBars(0);

    function tick(now) {
      if (!wState.isOpen) {
        wState.timerRafId = null;
        return;
      }
      if (!isEffectivelyPaused()) {
        const dt = Math.min(120, Math.max(0, now - wState.lastTickTs));
        wState.slideElapsedMs += dt;
      }
      wState.lastTickTs = now;

      const ratio = wState.slideElapsedMs / STORY_DURATION_MS;
      updateProgressBars(ratio);

      if (wState.slideElapsedMs >= STORY_DURATION_MS) {
        if (wState.slideIndex < TOTAL_SLIDES - 1) {
          wState.slideIndex++;
          renderSlide();
          return;
        } else {
          updateProgressBars(1);
          wState.timerRafId = null;
          closeWrappedOverlay();
          return;
        }
      }
      wState.timerRafId = requestAnimationFrame(tick);
    }

    wState.timerRafId = requestAnimationFrame(tick);
  }

  function animateCountUp(elId, target, durationMs = 780) {
    const el = document.getElementById(elId);
    if (!el) return;
    const start = performance.now();
    function step(now) {
      const t = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = String(Math.round(target * eased));
      if (t < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  // ==================== RENDERIZAÇÃO DOS 9 SLIDES ====================
  function buildProgressSegments() {
    const wrap = document.getElementById("ovw-progress-segments");
    if (!wrap) return;
    wrap.innerHTML = "";
    for (let i = 0; i < TOTAL_SLIDES; i++) {
      const seg = document.createElement("div");
      seg.className = "ovw-prog-seg";
      seg.innerHTML = `<div class="ovw-prog-fill" id="ovw-prog-fill-${i}"></div>`;
      seg.addEventListener("click", e => {
        e.stopPropagation();
        wState.slideIndex = i;
        renderSlide();
      });
      wrap.appendChild(seg);
    }
  }

  function applySlideTheme(idx) {
    const t = SLIDE_THEMES[idx] || SLIDE_THEMES[0];
    document.getElementById("ovw-bg").style.background = t.bg;
    document.getElementById("ovw-ribbon-a").style.background = t.ra;
    document.getElementById("ovw-ribbon-b").style.background = t.rb;
    document.getElementById("ovw-ring-1").style.transform = `translate(${(idx % 3) * 18}px, ${(idx % 2) * 20}px)`;
    document.getElementById("ovw-ring-2").style.transform = `translate(${-(idx % 2) * 18}px, ${-(idx % 3) * 16}px)`;
    document.getElementById("ovw-poster-backdrop").classList.remove("visible");
  }

  function hydratePosterImg(imgId, movieTitle, alsoBackdrop, expectedSlideIdx) {
    getPosterUrl(movieTitle).then(url => {
      const el = document.getElementById(imgId);
      if (el && url) el.src = url;
      if (alsoBackdrop && url && url !== "assets/icon.jpg" && wState.isOpen && wState.slideIndex === expectedSlideIdx) {
        const backdrop = document.getElementById("ovw-poster-backdrop");
        if (backdrop) {
          backdrop.style.backgroundImage = `url("${url}")`;
          backdrop.classList.add("visible");
        }
      }
    });
  }

  function renderSlide() {
    const r = wState.activeReport;
    const g = wState.groupStats;
    const idx = wState.slideIndex;
    const vp = document.getElementById("ovw-viewport");
    if (!vp || !r || !g) return;

    applySlideTheme(idx);

    let html = "";

    if (idx === 0) {
      let badge = "🍿 Fiel ao Cineminha";
      if (r.attendancePct === 100) badge = "👑 100% — Não faltou um único!";
      else if (r.attendancePct >= 90) badge = "🔥 Presença VIP do ano inteiro";
      else if (r.attendancePct >= 75) badge = "🎬 Figurinha carimbada do rolê";
      else if (r.attendancePct < 45) badge = "👻 Aparição Rara de 2026";

      html = `
        <div class="ovw-canvas">
          <span class="ovw-eyebrow solid-purple ovw-anim" style="--d:0;">🍿 Cineminhas de 2026</span>
          <h2 class="ovw-headline ovw-anim" style="--d:1;">${esc(r.user)}, olha o quanto você assistiu este ano:</h2>

          <div class="ovw-hero-panel ovw-pop" style="--d:2;">
            <div class="ovw-giant-wrap">
              <span class="ovw-giant-num" id="ovw-count-movies">0</span>
              <span class="ovw-giant-denom">de ${r.totalMovies} filmes</span>
            </div>
            <div class="ovw-att-track">
              <div class="ovw-att-fill" style="--target-w:${r.attendancePct}%;"></div>
            </div>
            <div class="ovw-sub-badges">
              <span class="ovw-mini-badge">${badge} (${r.attendancePct}%)</span>
              <span class="ovw-mini-badge">⏱️ ~${Math.round(r.count * 1.7)}h assistindo</span>
            </div>
          </div>

          <div class="ovw-timeline-row ovw-anim" style="--d:3;">
            <div class="ovw-timeline-box">
              <span class="ovw-timeline-label">1º filme do ano</span>
              <span class="ovw-timeline-movie">${esc(r.firstEntry?.movie || "—")}</span>
              <span class="ovw-timeline-date">${esc(r.firstEntry?.shortDate || "")} • ⭐ ${r.firstEntry?.nota ?? "—"}</span>
            </div>
            <div class="ovw-timeline-box">
              <span class="ovw-timeline-label">Mais recente</span>
              <span class="ovw-timeline-movie">${esc(r.lastEntry?.movie || "—")}</span>
              <span class="ovw-timeline-date">${esc(r.lastEntry?.shortDate || "")} • ⭐ ${r.lastEntry?.nota ?? "—"}</span>
            </div>
          </div>
        </div>
      `;
    } else if (idx === 1) {
      const notaDiff = r.avgNota - g.groupAvgNota;
      const diffLabel = notaDiff >= 0.25
        ? `+${fmtNum(notaDiff)} acima da galera`
        : notaDiff <= -0.25
          ? `${fmtNum(notaDiff)} abaixo da galera`
          : "Na média exata da galera";

      html = `
        <div class="ovw-canvas" style="gap:13px;">
          <span class="ovw-eyebrow ovw-anim" style="--d:0;">📊 Termômetro de Crítico</span>
          <h2 class="ovw-headline ovw-anim" style="--d:1;">Como você avaliou 2026</h2>

          <div class="ovw-explain-card ovw-anim" style="--d:2;">
            <span class="ovw-explain-title">${r.criticProfile.badge}</span>
            <p class="ovw-explain-desc">${esc(r.criticProfile.desc)}</p>
          </div>

          <div class="ovw-meter-stack">
            <div class="ovw-meter-card ovw-anim" style="--d:3;">
              <div class="ovw-meter-top">
                <span class="ovw-meter-title">⭐ Nota</span>
                <span class="ovw-meter-val" style="color:var(--ovw-gold);">${fmtNum(r.avgNota)}</span>
              </div>
              <div class="ovw-meter-track">
                <div class="ovw-meter-fill" style="--target-w:${r.avgNota * 10}%; background: linear-gradient(90deg, #f59e0b, #FFD60A);"></div>
                <div class="ovw-meter-marker" style="left:${g.groupAvgNota * 10}%;"></div>
              </div>
              <div class="ovw-meter-sub">
                <span>${diffLabel}</span>
                <span>Grupo: <strong>${fmtNum(g.groupAvgNota)}</strong></span>
              </div>
            </div>

            <div class="ovw-meter-card ovw-anim" style="--d:4;">
              <div class="ovw-meter-top">
                <span class="ovw-meter-title">😂 Risômetro</span>
                <span class="ovw-meter-val" style="color:var(--ovw-cyan);">${fmtNum(r.avgRiso)}</span>
              </div>
              <div class="ovw-meter-track">
                <div class="ovw-meter-fill" style="--target-w:${r.avgRiso * 10}%; background: linear-gradient(90deg, #3b82f6, #64D2FF);"></div>
                <div class="ovw-meter-marker" style="left:${g.groupAvgRiso * 10}%;"></div>
              </div>
              <div class="ovw-meter-sub">
                <span>Média do grupo: <strong>${fmtNum(g.groupAvgRiso)}</strong></span>
              </div>
              ${r.topRisoEntry ? `<div class="ovw-meter-peak">😂 Mais riu em: <strong>${esc(r.topRisoEntry.movie)}</strong> (${r.topRisoEntry.riso}/10)</div>` : ""}
            </div>

            <div class="ovw-meter-card ovw-anim" style="--d:5;">
              <div class="ovw-meter-top">
                <span class="ovw-meter-title">🏳️‍🌈 Lacrômetro</span>
                <span class="ovw-meter-val" style="color:var(--ovw-accent-light);">${fmtNum(r.avgLacre)}</span>
              </div>
              <div class="ovw-meter-track">
                <div class="ovw-meter-fill" style="--target-w:${r.avgLacre * 10}%; background: linear-gradient(90deg, #ef4444, #f59e0b, #22c55e, #3b82f6, #bf4ad4);"></div>
                <div class="ovw-meter-marker" style="left:${g.groupAvgLacre * 10}%;"></div>
              </div>
              <div class="ovw-meter-sub">
                <span>Média do grupo: <strong>${fmtNum(g.groupAvgLacre)}</strong></span>
              </div>
              ${r.topLacreEntry ? `<div class="ovw-meter-peak">🏳️‍🌈 Pico de lacre: <strong>${esc(r.topLacreEntry.movie)}</strong> (${r.topLacreEntry.lacre}/10)</div>` : ""}
            </div>
          </div>
        </div>
      `;
    } else if (idx === 2) {
      const bm = r.bestMovie;
      html = `
        <div class="ovw-canvas" style="gap:14px;">
          <span class="ovw-eyebrow gold ovw-anim" style="--d:0;">🏆 Seu Favorito de 2026</span>
          <h2 class="ovw-headline ovw-anim" style="--d:1; font-size:1.72rem;">O filme que roubou a cena no seu ano</h2>

          <div class="ovw-poster-stage ovw-pop" style="--d:2;">
            <div class="ovw-poster-frame is-floating">
              <img id="ovw-best-poster" src="assets/icon.jpg" alt="${esc(bm?.movie)}" referrerpolicy="no-referrer" />
              <div class="ovw-poster-sheen"></div>
              <span class="ovw-grade-badge">⭐ ${bm?.nota}/10</span>
            </div>
            <div class="ovw-movie-meta ovw-anim" style="--d:3;">
              <h3 class="ovw-movie-title">${esc(bm?.movie || "—")}</h3>
              <p class="ovw-movie-sub">${esc(bm?.shortDate || "")} • 😂 ${bm?.riso ?? "—"} • 🏳️‍🌈 ${bm?.lacre ?? "—"}</p>
            </div>
          </div>

          ${bm?.review ? `<div class="ovw-quote ovw-anim" style="--d:4;">“${esc(bm.review)}”</div>` : ""}

          ${r.bestRunners.length ? `
            <div class="ovw-runnerups ovw-anim" style="--d:5;">
              ${r.bestRunners.map((item, i) => `
                <div class="ovw-runnerup">
                  <span class="ovw-runnerup-title">${i + 2}º • ${esc(item.movie)}</span>
                  <span class="ovw-runnerup-score">⭐ ${item.nota}</span>
                </div>
              `).join("")}
            </div>
          ` : ""}
        </div>
      `;
    } else if (idx === 3) {
      const wm = r.worstMovie;
      html = `
        <div class="ovw-canvas" style="gap:14px;">
          <span class="ovw-eyebrow crimson ovw-anim" style="--d:0;">💀 O Trauma de 2026</span>
          <h2 class="ovw-headline ovw-anim" style="--d:1; font-size:1.72rem;">A sessão que testou sua sanidade</h2>

          <div class="ovw-poster-stage ovw-pop" style="--d:2;">
            <div class="ovw-poster-frame is-floating-trauma">
              <img id="ovw-worst-poster" src="assets/icon.jpg" alt="${esc(wm?.movie)}" referrerpolicy="no-referrer" />
              <div class="ovw-poster-sheen"></div>
              <span class="ovw-grade-badge bad">💀 ${wm?.nota}/10</span>
            </div>
            <div class="ovw-movie-meta ovw-anim" style="--d:3;">
              <h3 class="ovw-movie-title">${esc(wm?.movie || "—")}</h3>
              <p class="ovw-movie-sub">Assistido em ${esc(wm?.shortDate || "")} • 😂 ${wm?.riso ?? "—"} • 🏳️‍🌈 ${wm?.lacre ?? "—"}</p>
            </div>
          </div>

          ${wm?.review ? `<div class="ovw-quote ovw-anim" style="--d:4;">“${esc(wm.review)}”</div>` : ""}

          ${r.worstRunners.length ? `
            <div class="ovw-runnerups ovw-anim" style="--d:5;">
              ${r.worstRunners.map(item => `
                <div class="ovw-runnerup">
                  <span class="ovw-runnerup-title">🚩 ${esc(item.movie)}</span>
                  <span class="ovw-runnerup-score" style="color:#ff6961;">${item.nota}/10</span>
                </div>
              `).join("")}
            </div>
          ` : ""}
        </div>
      `;
    } else if (idx === 4) {
      const u = r.unpopular;
      const directionText = u && u.delta > 0
        ? `Você defendeu esse filme sozinho (+${fmtNum(u.absDelta)} pts acima da galera!)`
        : u
          ? `A galera gostou e você macetou (-${fmtNum(u.absDelta)} pts abaixo do grupo!)`
          : "";

      html = `
        <div class="ovw-canvas" style="gap:14px;">
          <span class="ovw-eyebrow solid-purple ovw-anim" style="--d:0;">🤯 Opinião Mais Impopular</span>
          <h2 class="ovw-headline ovw-anim" style="--d:1; font-size:1.72rem;">Quando você foi contra todo mundo</h2>

          ${u ? `
            <div class="ovw-poster-stage ovw-pop" style="--d:2;">
              <div class="ovw-poster-frame is-floating" style="width:148px;">
                <img id="ovw-unpop-poster" src="assets/icon.jpg" alt="${esc(u.entry.movie)}" referrerpolicy="no-referrer" />
                <div class="ovw-poster-sheen"></div>
              </div>
              <div class="ovw-movie-meta ovw-anim" style="--d:3;">
                <h3 class="ovw-movie-title">${esc(u.entry.movie)}</h3>
                <p class="ovw-movie-sub">${directionText}</p>
              </div>
            </div>

            <div class="ovw-vs-grid ovw-anim" style="--d:4;">
              <div class="ovw-vs-box">
                <span class="ovw-vs-val" style="color:var(--ovw-gold);">${u.entry.nota}</span>
                <span class="ovw-vs-lbl">Sua Nota</span>
              </div>
              <span class="ovw-vs-badge">${u.delta > 0 ? "+" : "-"}${fmtNum(u.absDelta)}</span>
              <div class="ovw-vs-box">
                <span class="ovw-vs-val">${fmtNum(u.othersAvg)}</span>
                <span class="ovw-vs-lbl">Resto do Grupo</span>
              </div>
            </div>

            ${u.entry.review ? `<div class="ovw-quote ovw-anim" style="--d:5;">“${esc(u.entry.review)}”</div>` : ""}
          ` : ""}
        </div>
      `;
    } else if (idx === 5) {
      const sm = r.soulmate;
      const nm = r.nemesis;
      html = `
        <div class="ovw-canvas" style="gap:15px;">
          <span class="ovw-eyebrow solid-purple ovw-anim" style="--d:0;">💘 Conexões do Cineminha</span>
          <h2 class="ovw-headline ovw-anim" style="--d:1;">Quem fechou (e quem tretou) com você</h2>

          <div class="ovw-duo-stack">
            ${sm ? `
              <div class="ovw-duo-card soulmate ovw-anim" style="--d:2;">
                <div class="ovw-duo-top">
                  <span class="ovw-duo-tag">💘 Alma Gêmea</span>
                  <span class="ovw-duo-pct">${sm.similarity}% sintonia</span>
                </div>
                <div class="ovw-duo-name">${esc(sm.otherUser)}</div>
                <p class="ovw-duo-desc">Em <strong>${sm.sharedCount} filmes juntos</strong>, suas notas tiveram diferença média de apenas <strong>${fmtNum(sm.mae)} pt</strong>.</p>
                ${sm.bestAgree ? `<div class="ovw-duo-pill">🤝 Sintonia pura em <strong>${esc(sm.bestAgree.movie)}</strong> (você: ${sm.bestAgree.myNota} • ${esc(sm.otherUser)}: ${sm.bestAgree.otherNota})</div>` : ""}
              </div>
            ` : ""}

            ${nm ? `
              <div class="ovw-duo-card nemesis ovw-anim" style="--d:3;">
                <div class="ovw-duo-top">
                  <span class="ovw-duo-tag">⚔️ Arqui-inimigo</span>
                  <span class="ovw-duo-pct">${100 - nm.similarity}% desacordo</span>
                </div>
                <div class="ovw-duo-name">${esc(nm.otherUser)}</div>
                <p class="ovw-duo-desc">Diferença média de <strong>${fmtNum(nm.mae)} pts</strong> nos <strong>${nm.sharedCount} filmes</strong> que viram juntos.</p>
                ${nm.biggestClash ? `<div class="ovw-duo-pill">🔥 Maior treta em <strong>${esc(nm.biggestClash.movie)}</strong> (você: ${nm.biggestClash.myNota} • ${esc(nm.otherUser)}: ${nm.biggestClash.otherNota})</div>` : ""}
              </div>
            ` : ""}
          </div>
        </div>
      `;
    } else if (idx === 6) {
      html = `
        <div class="ovw-canvas" style="gap:14px;">
          <span class="ovw-eyebrow ovw-anim" style="--d:0;">✍️ Suas Reviews em Números</span>
          <h2 class="ovw-headline ovw-anim" style="--d:1;">O seu estilo escrevendo críticas</h2>

          <div class="ovw-explain-card ovw-anim" style="--d:2;">
            <span class="ovw-explain-title">${r.writerProfile.badge}</span>
            <p class="ovw-explain-desc">${esc(r.writerProfile.desc)}</p>
          </div>

          <div class="ovw-words-row ovw-anim" style="--d:3;">
            <div class="ovw-words-box">
              <span class="ovw-words-num" id="ovw-count-words">0</span>
              <span class="ovw-words-lbl">palavras escritas</span>
            </div>
            <div class="ovw-words-box">
              <span class="ovw-words-num">${fmtNum(r.avgWords)}</span>
              <span class="ovw-words-lbl">média por review</span>
            </div>
          </div>

          ${r.topWords.length ? `
            <div class="ovw-anim" style="--d:4;">
              <p style="font-size:0.68rem; font-weight:700; text-transform:uppercase; letter-spacing:0.08em; color:var(--ovw-text-muted); margin-bottom:7px;">Palavras que você mais repetiu</p>
              <div class="ovw-top-words">
                ${r.topWords.map(([w, c]) => `<span class="ovw-word-chip">${esc(w)} <span>${c}×</span></span>`).join("")}
              </div>
            </div>
          ` : ""}

          ${r.longestReviewEntry ? `
            <div class="ovw-long-review ovw-anim" style="--d:5;">
              <div class="ovw-long-head">
                <span>📝 Sua maior crítica (${r.longestWords} palavras)</span>
                <span>${esc(r.longestReviewEntry.movie)} • ⭐ ${r.longestReviewEntry.nota}</span>
              </div>
              <p class="ovw-long-body">“${esc(r.longestReviewEntry.review)}”</p>
            </div>
          ` : ""}
        </div>
      `;
    } else if (idx === 7) {
      html = `
        <div class="ovw-canvas is-final">
          <div class="ovw-final-stage ovw-pop" style="--d:0;">
            <canvas id="ovw-final-canvas" class="ovw-final-canvas"></canvas>
          </div>

          <div class="ovw-actions-row ovw-anim" style="--d:2;">
            <button type="button" class="ovw-btn-primary" id="ovw-btn-download">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                <polyline points="7 10 12 15 17 10"></polyline>
                <line x1="12" y1="15" x2="12" y2="3"></line>
              </svg>
              <span>Baixar Card</span>
            </button>

            <button type="button" class="ovw-btn-whatsapp" id="ovw-btn-whatsapp">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path>
              </svg>
              <span>WhatsApp</span>
            </button>
          </div>
        </div>
      `;
    } else if (idx === 8) {
      // SLIDE 9: ENCERRAMENTO (REPLAY + SAIR + DICA DE CLICAR NA LOGO DO OVAVAT)
      html = `
        <div class="ovw-canvas">
          <div class="ovw-outro-center">
            <div class="ovw-outro-logo-wrap ovw-pop" style="--d:0;">
              <img src="assets/icon.jpg" alt="Cineminha do Ovavat" />
            </div>

            <span class="ovw-eyebrow solid-purple ovw-anim" style="--d:1;">🍿 Wrapped 2026</span>
            <h2 class="ovw-headline ovw-anim" style="--d:2;">Valeu por 2026, ${esc(r.user)}!</h2>

            <div class="ovw-outro-tip ovw-anim" style="--d:3;">
              <img src="assets/icon.jpg" alt="Logo do Ovavat" class="ovw-outro-tip-icon" />
              <p class="ovw-outro-tip-text">
                Quer rever seu Wrapped outra hora? É só clicar na <strong>logo do Ovavat</strong> lá no topo do site quando quiser!
              </p>
            </div>

            <div class="ovw-outro-actions ovw-anim" style="--d:4;">
              <button type="button" class="ovw-btn-primary" id="ovw-btn-replay">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <polyline points="1 4 1 10 7 10"></polyline>
                  <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"></path>
                </svg>
                <span>Rever Wrapped</span>
              </button>

              <button type="button" class="ovw-btn-secondary" id="ovw-btn-exit">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <line x1="18" y1="6" x2="6" y2="18"></line>
                  <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
                <span>Sair</span>
              </button>
            </div>
          </div>
        </div>
      `;
    }

    vp.innerHTML = html;
    vp.scrollTop = 0;

    if (idx === 0) animateCountUp("ovw-count-movies", r.count, 820);
    if (idx === 6) animateCountUp("ovw-count-words", r.totalWords, 880);

    if (idx === 2 && r.bestMovie) hydratePosterImg("ovw-best-poster", r.bestMovie.movie, true, 2);
    if (idx === 3 && r.worstMovie) hydratePosterImg("ovw-worst-poster", r.worstMovie.movie, true, 3);
    if (idx === 4 && r.unpopular) hydratePosterImg("ovw-unpop-poster", r.unpopular.entry.movie, true, 4);

    if (idx === 7) {
      refreshFinalCardCanvas();
      document.getElementById("ovw-btn-download")?.addEventListener("click", e => {
        e.stopPropagation();
        downloadExactCardPng();
      });
      document.getElementById("ovw-btn-whatsapp")?.addEventListener("click", e => {
        e.stopPropagation();
        shareToWhatsApp();
      });
    }

    if (idx === 8) {
      document.getElementById("ovw-btn-replay")?.addEventListener("click", e => {
        e.stopPropagation();
        wState.isManuallyPaused = false;
        wState.isHoldPaused = false;
        syncPauseUI();
        startWrappedMusic(true);
        wState.slideIndex = 0;
        renderSlide();
      });
      document.getElementById("ovw-btn-exit")?.addEventListener("click", e => {
        e.stopPropagation();
        closeWrappedOverlay();
      });
    }

    startStoryTimer();
  }

  function canvasToPngBlob(canvas) {
    return new Promise((resolve, reject) => {
      try {
        canvas.toBlob(blob => {
          if (blob) resolve(blob);
          else reject(new Error("Falha ao gerar PNG"));
        }, "image/png");
      } catch (err) {
        reject(err);
      }
    });
  }

  async function shareToWhatsApp() {
    const canvas = document.getElementById("ovw-final-canvas");
    const r = wState.activeReport;
    if (!canvas || !r) return;

    await refreshFinalCardCanvas();

    const fileName = `ovavat-wrapped-2026-${r.user.toLowerCase()}.png`;
    let blob;
    try {
      blob = await canvasToPngBlob(canvas);
    } catch (_) {
      notify("Não foi possível preparar a imagem do card.");
      return;
    }

    // 1. Celular (iOS / Android / PWA): Compartilha o arquivo PNG direto via Share Sheet (WhatsApp, Stories, etc.)
    try {
      const file = new File([blob], fileName, { type: "image/png" });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: `Cineminha do Ovavat • Wrapped 2026 (${r.user})`
        });
        return;
      }
    } catch (err) {
      if (err && err.name === "AbortError") return; // Usuário cancelou o compartilhamento
    }

    // 2. PC / Desktop: Copia a imagem PNG direto pra área de transferência para colar (Ctrl+V) no WhatsApp
    try {
      if (navigator.clipboard && window.ClipboardItem) {
        await navigator.clipboard.write([
          new ClipboardItem({ "image/png": blob })
        ]);
        notify("Imagem copiada! Agora é só colar (Ctrl+V) no WhatsApp.");
        return;
      }
    } catch (_) {}

    // 3. Fallback universal: baixa a imagem PNG para anexar no WhatsApp
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.download = fileName;
    link.href = url;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    notify("Card baixado! Agora é só anexar no WhatsApp.");
  }

  async function downloadExactCardPng() {
    const canvas = document.getElementById("ovw-final-canvas");
    const r = wState.activeReport;
    if (!canvas || !r) return;

    await refreshFinalCardCanvas();
    const link = document.createElement("a");
    link.download = `ovavat-wrapped-2026-${r.user.toLowerCase()}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
    notify("Card baixado em alta qualidade!");
  }

  // ==================== CONTROLES DO OVERLAY ====================
  function goPrev() {
    if (wState.slideIndex > 0) {
      wState.slideIndex--;
      renderSlide();
    } else {
      renderSlide();
    }
  }

  function goNext() {
    if (wState.slideIndex < TOTAL_SLIDES - 1) {
      wState.slideIndex++;
      renderSlide();
    }
  }

  function bindOverlayInteractions() {
    if (wState.interactionsBound) return;
    wState.interactionsBound = true;

    const viewport = document.getElementById("ovw-viewport");
    const pauseBtn = document.getElementById("ovw-btn-pause");
    const muteBtn = document.getElementById("ovw-btn-mute");
    const closeBtn = document.getElementById("ovw-btn-close");

    muteBtn?.addEventListener("click", e => {
      e.stopPropagation();
      wState.isMuted = !wState.isMuted;
      syncMuteUI();
      if (!wState.isMuted && wState.isOpen && !isEffectivelyPaused()) {
        startWrappedMusic(false);
      }
    });

    pauseBtn?.addEventListener("click", e => {
      e.stopPropagation();
      wState.isManuallyPaused = !wState.isManuallyPaused;
      wState.lastTickTs = performance.now();
      syncPauseUI();
    });

    closeBtn?.addEventListener("click", e => {
      e.stopPropagation();
      closeWrappedOverlay();
    });

    let pressTimer = null;
    let didHoldPause = false;
    let startX = 0;
    let startY = 0;

    function onPointerDown(e) {
      if (e.target.closest("button, a, .ovw-prog-seg")) return;
      didHoldPause = false;
      startX = e.clientX;
      startY = e.clientY;
      clearTimeout(pressTimer);
      pressTimer = setTimeout(() => {
        didHoldPause = true;
        wState.isHoldPaused = true;
        wState.lastTickTs = performance.now();
        syncPauseUI();
      }, 180);
    }

    function onPointerUp(e) {
      clearTimeout(pressTimer);
      if (didHoldPause) {
        wState.isHoldPaused = false;
        wState.lastTickTs = performance.now();
        didHoldPause = false;
        syncPauseUI();
        return;
      }
      if (e.target.closest("button, a, .ovw-prog-seg")) return;

      const dx = e.clientX - startX;
      const dy = e.clientY - startY;

      if (Math.abs(dx) > 46 && Math.abs(dx) > Math.abs(dy) * 1.3) {
        if (dx < 0) goNext();
        else goPrev();
        return;
      }

      if (Math.abs(dx) < 16 && Math.abs(dy) < 16) {
        const rect = viewport.getBoundingClientRect();
        const relX = (e.clientX - rect.left) / rect.width;
        if (relX < 0.32) goPrev();
        else goNext();
      }
    }

    function onPointerCancel() {
      clearTimeout(pressTimer);
      if (didHoldPause) {
        wState.isHoldPaused = false;
        wState.lastTickTs = performance.now();
        didHoldPause = false;
        syncPauseUI();
      }
    }

    viewport?.addEventListener("pointerdown", onPointerDown);
    viewport?.addEventListener("pointerup", onPointerUp);
    viewport?.addEventListener("pointercancel", onPointerCancel);
    viewport?.addEventListener("pointerleave", onPointerCancel);

    document.addEventListener("keydown", e => {
      if (!wState.isOpen) return;
      if (e.key === "ArrowRight") {
        e.preventDefault();
        goNext();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        goPrev();
      } else if (e.key === " ") {
        e.preventDefault();
        wState.isManuallyPaused = !wState.isManuallyPaused;
        wState.lastTickTs = performance.now();
        syncPauseUI();
      } else if (e.key === "Escape") {
        e.preventDefault();
        closeWrappedOverlay();
      }
    });
  }

  // ==================== ABRIR / FECHAR WRAPPED & POPUP ====================
  function closeWrappedPopup() {
    document.getElementById("modal-wrapped-2026")?.classList.add("hidden");
  }

  function closeWrappedOverlay() {
    wState.isOpen = false;
    stopStoryTimer();
    stopWrappedMusic();
    document.getElementById("ovw-overlay")?.classList.add("hidden");
    document.body.style.overflow = "";
  }

  async function openWrappedOverlay(options = {}) {
    const isPreview = Boolean(options && options.preview);
    let ctx = resolveLoggedInWrappedContext();
    if (!ctx) {
      if (isPreview) {
        ctx = { author: "Fruet", username: "fruet" };
      } else {
        return;
      }
    }

    closeWrappedPopup();
    if (!isPreview) {
      markWrappedSeen(ctx.username);
    }

    const overlay = document.getElementById("ovw-overlay");
    const loadingEl = document.getElementById("ovw-loading-screen");
    const storyEl = document.getElementById("ovw-story-screen");
    if (!overlay || !loadingEl || !storyEl) return;

    bindOverlayInteractions();

    wState.isOpen = true;
    wState.isManuallyPaused = false;
    wState.isHoldPaused = false;
    wState.cachedBestPosterImg = null;
    syncMuteUI();
    syncPauseUI();
    // Inicia a música diretamente dentro do clique do usuário (garante autoplay no iOS/Android)
    startWrappedMusic(true);

    document.body.style.overflow = "hidden";
    loadingEl.classList.remove("hidden");
    storyEl.classList.add("hidden");
    overlay.classList.remove("hidden");

    try {
      await ensureWrappedDatasetLoaded();
      const report = buildUserReport(ctx.author);
      if (!report) {
        closeWrappedOverlay();
        notify("Nenhuma avaliação de 2026 encontrada para sua conta.");
        return;
      }

      wState.activeUser = ctx.author;
      wState.activeReport = report;
      wState.slideIndex = 0;

      const headerUserEl = document.getElementById("ovw-header-user");
      if (headerUserEl) headerUserEl.textContent = ctx.author;

      // Pré-carrega posters chave + imagem CORS-safe do #1
      if (report.bestMovie) {
        getPosterUrl(report.bestMovie.movie).then(url => {
          loadCorsSafeImage(url).then(img => {
            if (img) {
              wState.cachedBestPosterImg = img;
              if (wState.isOpen && wState.slideIndex === 7) refreshFinalCardCanvas();
            }
          });
        });
      }
      if (report.worstMovie) getPosterUrl(report.worstMovie.movie);
      if (report.unpopular) getPosterUrl(report.unpopular.entry.movie);

      loadingEl.classList.add("hidden");
      storyEl.classList.remove("hidden");
      buildProgressSegments();
      renderSlide();
    } catch (_) {
      closeWrappedOverlay();
      notify("Erro ao carregar seu Wrapped 2026. Tente novamente!");
    }
  }

  function syncBrandLogoTrigger() {
    const logoBtn = document.getElementById("brand-icon-trigger");
    if (!logoBtn) return;

    const ctx = isWrappedSeasonActive() ? resolveLoggedInWrappedContext() : null;
    const canOpen = Boolean(ctx);
    logoBtn.classList.toggle("has-wrapped", canOpen);
    logoBtn.setAttribute(
      "title",
      canOpen ? "Abrir meu Wrapped 2026" : "Cineminha do Ovavat"
    );
  }

  async function checkAndShowPopup() {
    syncBrandLogoTrigger();
    if (!WRAPPED_AUTO_POPUP_ENABLED) return;

    if (!isWrappedSeasonActive()) return;
    const ctx = resolveLoggedInWrappedContext();
    if (!ctx) return; // Obrigatório estar logado!
    if (hasSeenWrapped(ctx.username)) return;
    if (wState.isOpen) return;

    // Garante que a pessoa realmente tem avaliações em 2026 antes de mostrar o pop-up
    try {
      const g = await ensureWrappedDatasetLoaded();
      if (!g.byUser.has(ctx.author)) return;
    } catch (_) {
      return;
    }

    const modal = document.getElementById("modal-wrapped-2026");
    const titleEl = document.getElementById("wrapped-popup-title");
    const descEl = document.getElementById("wrapped-popup-desc");
    if (!modal) return;

    if (titleEl) {
      titleEl.textContent = `Seu Wrapped 2026 chegou, ${ctx.author}!`;
    }
    if (descEl) {
      descEl.textContent = "Preparamos sua retrospectiva dos Cineminhas de 2026 com suas notas, traumas, alma gêmea e muito mais.";
    }

    modal.classList.remove("hidden");
  }

  function initWrappedModule() {
    const logoBtn = document.getElementById("brand-icon-trigger");
    logoBtn?.addEventListener("click", () => {
      if (!isWrappedSeasonActive()) return;
      const ctx = resolveLoggedInWrappedContext();
      if (!ctx) {
        notify("Entre na sua conta pelo ícone de perfil no topo para ver seu Wrapped 2026!");
        return;
      }
      openWrappedOverlay();
    });

    document.getElementById("btn-wrapped-open")?.addEventListener("click", () => {
      openWrappedOverlay();
    });

    document.getElementById("btn-wrapped-later")?.addEventListener("click", () => {
      closeWrappedPopup();
    });

    document.getElementById("modal-wrapped-2026")?.addEventListener("click", e => {
      if (e.target && e.target.id === "modal-wrapped-2026") {
        closeWrappedPopup();
      }
    });

    // Atalho discreto para prévia: clicar em "?" (Como Jogar) e depois no círculo "1"
    // Não marca como visto e não interfere em nada no pop-up automático de 18/12
    document.getElementById("help-step-1-wrapped")?.addEventListener("click", e => {
      e.stopPropagation();
      document.getElementById("modal-help")?.classList.add("hidden");
      openWrappedOverlay({ preview: true });
    });

    if (WRAPPED_AUTO_POPUP_ENABLED) {
      // Verifica virada do horário de liberação (caso o site fique aberto antes de 23:30)
      setInterval(() => {
        if (isWrappedSeasonActive()) {
          checkAndShowPopup();
        }
      }, 15000);
    }

    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") {
        pauseWrappedMusic();
      } else if (document.visibilityState === "visible") {
        if (wState.isOpen && !isEffectivelyPaused()) {
          startWrappedMusic(false);
        }
        checkAndShowPopup();
      }
    });

    syncBrandLogoTrigger();
  }

  window.OvavatWrapped = {
    init: initWrappedModule,
    checkLaunchPopup: checkAndShowPopup,
    syncLogoState: syncBrandLogoTrigger,
    open: openWrappedOverlay,
    close: closeWrappedOverlay
  };
})();
