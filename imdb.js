// ============================================================================
// CINEMINHA DO OVAVAT • IMDb DO OVAVAT (BÚSSOLA 4 QUADRANTES + LISTA GERAL)
// ============================================================================

(function () {
  const IMDB_SHEET_ID = "1tc1H0_WYPXklo5YnFsU8CJ9trZKHK9Yd6oJnDHWZUFE";
  const IMDB_GVIZ_JSONP_URL = `https://docs.google.com/spreadsheets/d/${IMDB_SHEET_ID}/gviz/tq?tqx=out:json;responseHandler:__ovavatImdbChartCb`;
  const IMDB_POSTER_CACHE_KEY = "ovavat_poster_cache_v9_wikidata_ptbr";

  const MONTHS_PT = [
    "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
    "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
  ];

  const QUAD_COLORS = {
    tr: "#3b82f6",
    tl: "#ef4444",
    br: "#a855f7",
    bl: "#22c55e"
  };

  const AXIS_META = {
    nota: { low: "RUIM 👽", high: "BOM 👹" },
    riso: { low: "NEM RI 😐", high: "EU RI 😂" },
    lacre: { low: "RAIZ 🇻🇦", high: "LACROU 🏳️‍🌈" }
  };

  const st = {
    initialized: false,
    loaded: false,
    loadingPromise: null,
    allMovies: [],
    votesList: [],
    dataHash: "",
    lastRenderedReviewsSig: "",
    renderedReviewKeys: new Set(),
    optimisticVotes: [],
    livePollTimer: null,
    liveRateMovie: "",
    selectedYear: "2026",
    selectedQuad: "all",
    quadPaletteOpen: false,
    chartMode: "2d", // "2d" | "3d" (somente sessão atual, 2025+)
    axisX: "nota",
    axisY: "riso",
    sortBy: "date",
    sortDir: "desc",
    mobileMetric: "nota",
    search: "",
    selectedMovieKey: null,
    last2dStageHeight: 0,
    posterCache: {}
  };

  // Estado da câmera orbital do Gráfico 3D (Nota × Risômetro × Lacrômetro)
  const cam3d = {
    yaw: -0.62,
    pitch: 0.38,
    zoom: 1,
    targetZoom: 1,
    panX: 0,
    panY: 0,
    targetPanX: 0,
    targetPanY: 0,
    velYaw: 0,
    velPitch: 0,
    dragging: false,
    moved: false,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    activePointers: new Map(),
    pinching: false,
    pinchStartDist: 0,
    pinchStartZoom: 1,
    pinchStartMidX: 0,
    pinchStartMidY: 0,
    pinchStartPanX: 0,
    pinchStartPanY: 0,
    rafId: null,
    projectedPoints: []
  };

  const LIVE_POLL_INTERVAL_MS = 5000;

  function esc(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // ==================== PRÉVIA DE MÍDIA EM LINKS DE REVIEWS (YOUTUBE / IMAGENS) ====================
  const REVIEW_URL_REGEX = /(?:https?:\/\/[^\s<>"'`]+|(?:www\.)?(?:youtube\.com\/(?:watch\?[^\s<>"'`]+|(?:shorts|embed|live)\/[A-Za-z0-9_-]{11}[^\s<>"'`]*)|youtu\.be\/[A-Za-z0-9_-]{11}[^\s<>"'`]*|i\.imgur\.com\/[A-Za-z0-9]+(?:\.[a-z0-9]+)?))/gi;
  const DIRECT_IMAGE_EXT_RE = /\.(png|jpe?g|gif|webp|avif|bmp)$/i;

  function parseReviewMediaUrl(rawMatch) {
    let cleaned = String(rawMatch || "").trim().replace(/[.,;:!?\]}'"]+$/g, "");
    while (cleaned.endsWith(")") && (cleaned.match(/\(/g) || []).length < (cleaned.match(/\)/g) || []).length) {
      cleaned = cleaned.slice(0, -1);
    }
    if (!cleaned) return null;

    const normalizedStr = /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;
    let urlObj;
    try {
      urlObj = new URL(normalizedStr);
    } catch (_) {
      return null;
    }
    if (urlObj.protocol !== "http:" && urlObj.protocol !== "https:") return null;

    const host = urlObj.hostname.toLowerCase().replace(/^www\./, "");
    const pathname = urlObj.pathname || "/";
    const href = urlObj.href;

    // 1. YouTube (watch, youtu.be, shorts, embed, live)
    if (host === "youtube.com" || host === "m.youtube.com" || host === "music.youtube.com" || host === "youtu.be") {
      let videoId = "";
      if (host === "youtu.be") {
        videoId = pathname.split("/").filter(Boolean)[0] || "";
      } else if (pathname === "/watch" || pathname === "/watch/") {
        videoId = urlObj.searchParams.get("v") || "";
      } else {
        const segs = pathname.split("/").filter(Boolean);
        if (segs.length >= 2 && ["shorts", "embed", "live", "v"].includes(segs[0].toLowerCase())) {
          videoId = segs[1];
        }
      }
      if (/^[A-Za-z0-9_-]{11}$/.test(videoId)) {
        return {
          type: "youtube",
          key: `yt:${videoId}`,
          href,
          thumbUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
          label: "YouTube"
        };
      }
      return null;
    }

    // 2. Imgur (direto i.imgur.com ou página de imagem única imgur.com/<id>)
    if (host === "i.imgur.com") {
      const m = pathname.match(/^\/([A-Za-z0-9]{4,16})(?:\.([a-z0-9]+))?$/i);
      if (m) {
        const id = m[1];
        const ext = (m[2] || "").toLowerCase();
        const imgExt = !ext ? "jpg" : (ext === "gifv" || ext === "mp4" ? "gif" : ext);
        if (["png", "jpg", "jpeg", "gif", "webp", "avif"].includes(imgExt)) {
          const imgUrl = `https://i.imgur.com/${id}.${imgExt}`;
          return {
            type: "image",
            key: `img:${imgUrl}`,
            href,
            imgUrl,
            label: "Imgur"
          };
        }
      }
    }
    if (host === "imgur.com" || host === "m.imgur.com") {
      const m = pathname.match(/^\/([A-Za-z0-9]{5,12})\/?$/);
      if (m) {
        const imgUrl = `https://i.imgur.com/${m[1]}.jpg`;
        return {
          type: "image",
          key: `img:${imgUrl}`,
          href,
          imgUrl,
          label: "Imgur"
        };
      }
    }

    // 3. Extensão direta de imagem / GIF ou hosts de imagem conhecidos
    const hasImgExt = DIRECT_IMAGE_EXT_RE.test(pathname);
    const isKnownImageHost =
      host === "i.redd.it" ||
      (host === "pbs.twimg.com" && pathname.startsWith("/media/")) ||
      host === "i.giphy.com" ||
      (host === "media.giphy.com" && pathname.startsWith("/media/")) ||
      host === "media.tenor.com" ||
      host === "c.tenor.com";

    if (hasImgExt || isKnownImageHost) {
      let label = /\.gif$/i.test(pathname) ? "GIF" : "Imagem";
      if (host === "i.redd.it" || host.endsWith(".reddit.com")) label = "Reddit";
      else if (host === "pbs.twimg.com") label = "X";
      else if (host.includes("giphy")) label = "Giphy";
      else if (host.includes("tenor")) label = "Tenor";
      else if (host.includes("discordapp")) label = "Discord";
      else if (host.includes("wikimedia.org")) label = "Wikimedia";
      return {
        type: "image",
        key: `img:${href}`,
        href,
        imgUrl: href,
        label
      };
    }

    return null;
  }

  function extractReviewMedia(rawText) {
    const str = String(rawText || "");
    if (!str || !/[./]/.test(str)) return [];
    const matches = str.match(REVIEW_URL_REGEX);
    if (!matches || !matches.length) return [];

    const items = [];
    const seen = new Set();
    for (const raw of matches) {
      const parsed = parseReviewMediaUrl(raw);
      if (!parsed || seen.has(parsed.key)) continue;
      seen.add(parsed.key);
      items.push(parsed);
      if (items.length >= 3) break;
    }
    return items;
  }

  const MEDIA_ERROR_HANDLER =
    "var c=this.closest('.review-media-card');if(c){var p=c.parentElement;c.remove();if(p&&!p.children.length){if(p.id==='review-media-box')p.classList.add('hidden');else p.remove();}}";

  function buildReviewMediaHtml(rawText, opts = {}) {
    const items = extractReviewMedia(rawText);
    if (!items.length) return "";

    const cardsHtml = items
      .map(item => {
        if (item.type === "youtube") {
          return `
            <div class="review-media-card is-youtube">
              <img class="review-media-img" src="${esc(item.thumbUrl)}" alt="Prévia do vídeo no YouTube" loading="lazy" referrerpolicy="no-referrer" onerror="${MEDIA_ERROR_HANDLER}" />
              <span class="review-media-badge">${esc(item.label)}</span>
            </div>
          `;
        }
        return `
          <div class="review-media-card is-image">
            <img class="review-media-img" src="${esc(item.imgUrl)}" alt="Imagem da review" loading="lazy" referrerpolicy="no-referrer" onerror="${MEDIA_ERROR_HANDLER}" />
            <span class="review-media-badge">${esc(item.label)}</span>
          </div>
        `;
      })
      .join("");

    if (opts.innerOnly) return cardsHtml;
    return `<div class="review-media-list">${cardsHtml}</div>`;
  }

  window.buildReviewMediaHtml = buildReviewMediaHtml;

  function normKey(s) {
    return String(s || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
  }

  function fmtDec(v) {
    return Number(v || 0).toFixed(2).replace(".", ",");
  }

  function normMovie(raw) {
    const c = String(raw || "").trim();
    if (c === "A Herança (2024)") return "A Herança";
    if (c === "Casa Grande (2014)") return "Casa Grande";
    return c;
  }

  function parseDateInfo(dateStr) {
    const m = String(dateStr || "").match(/(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{2}):(\d{2})(?::(\d{2}))?)?/);
    if (!m) return { ts: 0, fullTs: 0, year: "", label: "—", timeLabel: "" };
    const dd = Number(m[1]), mm = Number(m[2]), yyyy = Number(m[3]);
    const hh = m[4] != null ? Number(m[4]) : 0;
    const mi = m[5] != null ? Number(m[5]) : 0;
    const ss = m[6] != null ? Number(m[6]) : 0;
    return {
      ts: Date.UTC(yyyy, mm - 1, dd),
      fullTs: Date.UTC(yyyy, mm - 1, dd, hh, mi, ss),
      year: String(yyyy),
      label: `${dd} de ${MONTHS_PT[mm - 1]}`,
      timeLabel: m[4] != null ? `${m[4]}:${m[5]}` : ""
    };
  }

  function getQuadrant(nota, yVal, yMid = 5) {
    if (nota >= 5 && yVal >= yMid) return "tr";
    if (nota < 5 && yVal >= yMid) return "tl";
    if (nota >= 5 && yVal < yMid) return "br";
    return "bl";
  }

  function getYearMode(year = st.selectedYear) {
    if (year === "all") return "riso";
    if (year === "all_years") return "all_nota";
    if (year === "all_idade") return "idade";
    const yNum = Number(year);
    if (yNum >= 2025) return "riso";
    if (yNum === 2022) return "idade10";
    if (yNum <= 2024) return "idade";
    return "riso";
  }

  function isIdadeMode(mode = getYearMode()) {
    return mode === "idade" || mode === "idade10";
  }

  function matchesSelectedYear(m) {
    if (st.selectedYear === "all_years") return true;
    if (st.selectedYear === "all") return Number(m.year) >= 2025;
    if (st.selectedYear === "all_idade") return Number(m.year) <= 2024;
    return m.year === st.selectedYear;
  }

  function getMovieMetricVal(m, metric) {
    if (metric === "nota") return m.nota;
    if (metric === "riso") return m.riso;
    if (metric === "lacre") return m.lacre;
    return null;
  }

  function getMovieXVal(m, mode = getYearMode()) {
    if (mode === "riso") return getMovieMetricVal(m, st.axisX);
    return m.nota;
  }

  function getMovieYVal(m, mode = getYearMode()) {
    if (mode === "riso") return getMovieMetricVal(m, st.axisY);
    if (mode === "idade") return m.idade18;
    if (mode === "idade10") return m.idade;
    return null;
  }

  function getActiveMovieQuad(m, mode = getYearMode()) {
    if (mode === "all_nota") return null;
    const xVal = getMovieXVal(m, mode);
    const yVal = getMovieYVal(m, mode);
    if (xVal == null || yVal == null) return null;
    const yMid = mode === "idade" ? 13 : 5;
    return getQuadrant(xVal, yVal, yMid);
  }

  function setQuadPaletteOpen(open) {
    const next = Boolean(open);
    st.quadPaletteOpen = next;
    const row = document.getElementById("imdb-quad-filter-row");
    const bar = document.getElementById("imdb-quad-filter-bar");
    const drawer = document.getElementById("imdb-quad-swatches-drawer");
    const btn = document.getElementById("btn-imdb-quad-expand");
    row?.classList.toggle("is-palette-open", next);
    bar?.classList.toggle("is-expanded", next);
    drawer?.setAttribute("aria-hidden", String(!next));
    if (btn) {
      btn.setAttribute("aria-expanded", String(next));
      btn.setAttribute("aria-label", next ? "Fechar filtros de cor" : "Abrir filtros de cor");
      btn.setAttribute("title", next ? "Fechar cores" : "Filtrar por cor");
    }
  }

  function syncQuadBarColorState() {
    const bar = document.getElementById("imdb-quad-filter-bar");
    if (!bar) return;
    const active = st.selectedQuad && st.selectedQuad !== "all" ? st.selectedQuad : null;
    bar.classList.toggle("has-active-color", Boolean(active));
    if (active && QUAD_COLORS[active]) {
      bar.style.setProperty("--active-q-color", QUAD_COLORS[active]);
      bar.style.setProperty("--active-q-tint", `${QUAD_COLORS[active]}33`);
    } else {
      bar.style.removeProperty("--active-q-color");
      bar.style.removeProperty("--active-q-tint");
    }
  }

  function updateAxesModalUI() {
    const is3d = st.chartMode === "3d";
    const dimBtn = document.getElementById("btn-imdb-toggle-3d");
    if (dimBtn) {
      dimBtn.textContent = is3d ? "2D" : "3D";
      dimBtn.classList.toggle("is-3d", is3d);
      dimBtn.setAttribute("aria-pressed", String(is3d));
      const label = is3d ? "Voltar para gráfico 2D" : "Alternar para gráfico 3D";
      dimBtn.setAttribute("title", label);
      dimBtn.setAttribute("aria-label", label);
    }

    document.querySelectorAll("#modal-imdb-axes .rate-name-chip").forEach(btn => {
      const axis = btn.dataset.axis;
      const metric = btn.dataset.metric;
      const isActive = (axis === "x" && metric === st.axisX) || (axis === "y" && metric === st.axisY);
      btn.classList.toggle("active", isActive);
    });
    const isCustomAxes = st.axisX !== "nota" || st.axisY !== "riso";
    const editBtn = document.getElementById("btn-imdb-axes-picker");
    editBtn?.classList.toggle("is-custom", isCustomAxes);
    editBtn?.classList.toggle("hidden", is3d);
    const resetBtn = document.getElementById("btn-imdb-axes-reset");
    if (resetBtn) resetBtn.disabled = !isCustomAxes;
  }

  function getNotaRgbTuple(v) {
    const t = Math.min(1, Math.max(0, v / 10));
    let r, g, b;
    if (t < 0.5) {
      const k = Math.pow(t / 0.5, 1.35);
      r = Math.round(214 + (240 - 214) * k);
      g = Math.round(36 + (194 - 36) * k);
      b = Math.round(36 + (75 - 36) * k);
    } else {
      const k = (t - 0.5) / 0.5;
      r = Math.round(240 + (45 - 240) * k);
      g = Math.round(194 + (164 - 194) * k);
      b = Math.round(75 + (78 - 75) * k);
    }
    return [r, g, b];
  }

  // ==================== CORES EM MAPA DE CALOR ====================
  function getNotaStyle(v) {
    const t = Math.min(1, Math.max(0, v / 10));
    let r, g, b;
    if (t < 0.5) {
      const k = Math.pow(t / 0.5, 1.35);
      r = Math.round(214 + (240 - 214) * k);
      g = Math.round(36 + (194 - 36) * k);
      b = Math.round(36 + (75 - 36) * k);
    } else {
      const k = (t - 0.5) / 0.5;
      r = Math.round(240 + (45 - 240) * k);
      g = Math.round(194 + (164 - 194) * k);
      b = Math.round(75 + (78 - 75) * k);
    }
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return `background:rgb(${r},${g},${b}); color:${lum > 0.62 ? "#1C1C1E" : "#FFFFFF"};`;
  }

  function getRisoStyle(v) {
    const t = Math.min(1, Math.max(0, v / 10));
    const r = Math.round(218 + (52 - 218) * t);
    const g = Math.round(232 + (118 - 232) * t);
    const b = Math.round(252 + (244 - 252) * t);
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return `background:rgb(${r},${g},${b}); color:${lum > 0.64 ? "#162A4C" : "#FFFFFF"};`;
  }

  function getLacreStyle(v) {
    const t = Math.min(1, Math.max(0, v / 10));
    const r = Math.round(252 + (214 - 252) * t);
    const g = Math.round(218 + (36 - 218) * t);
    const b = Math.round(240 + (152 - 240) * t);
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return `background:rgb(${r},${g},${b}); color:${lum > 0.64 ? "#591542" : "#FFFFFF"};`;
  }

  function getIdadeStyle(v, isScale10 = false) {
    const val = isScale10 ? 8 + Math.min(10, Math.max(0, v)) : v;
    if (val >= 18) return "background:#1D1D1B; color:#FFFFFF;";
    if (val >= 16) return "background:#ED1C24; color:#FFFFFF;";
    if (val >= 14) return "background:#F58220; color:#FFFFFF;";
    if (val >= 12) return "background:#F8C300; color:#1C1C1E;";
    if (val >= 10) return "background:#00A0E3; color:#FFFFFF;";
    return "background:#00A859; color:#FFFFFF;";
  }

  function getGlobalRankMap() {
    const pool = [...st.allMovies];
    pool.sort((a, b) => {
      if (Math.abs(b.nota - a.nota) > 1e-6) return b.nota - a.nota;
      return a.movie.localeCompare(b.movie, "pt-BR", { sensitivity: "base" });
    });
    const ranks = new Map();
    pool.forEach((m, idx) => ranks.set(m.key, idx + 1));
    return ranks;
  }

  function buildRankBadgeHtml(rank) {
    if (!rank) return "";
    return `<span class="movie-rank-badge" title="Posição no ranking geral por nota"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"></path><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"></path><path d="M4 22h16"></path><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"></path><path d="M14 14.66V17c0 .55-.47.98.97 1.21C16.15 18.75 17 20.24 17 22"></path><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"></path></svg>${rank}</span>`;
  }

  // ==================== LEITURA DA PLANILHA ====================
  function parseGvizTable(table) {
    const rows = (table && table.rows) || [];
    const map = new Map();
    const votesList = [];

    for (let idx = 0; idx < rows.length; idx++) {
      const row = rows[idx];
      const c = row && row.c ? row.c : [];
      const dateStr = c[0] ? (c[0].f || String(c[0].v || "")) : "";
      const movie = c[1] && c[1].v != null ? normMovie(c[1].v) : "";
      if (!movie) continue;

      const dt = parseDateInfo(dateStr);
      if (!dt.year) continue;
      const yearNum = Number(dt.year);

      const nota = c[2] && c[2].v != null ? Number(String(c[2].v).replace(",", ".")) : null;
      const authorRaw = c[3] && c[3].v != null ? String(c[3].v).trim() : "Anônimo";
      const isLetterboxd = /\(\s*letterboxd\s*\)/i.test(authorRaw) || /^letterboxd$/i.test(authorRaw);
      const author = authorRaw.replace(/\s*\(\s*letterboxd\s*\)\s*/gi, "").trim() || authorRaw || "Anônimo";
      const col4 = c[4] && c[4].v != null ? Number(String(c[4].v).replace(",", ".")) : null;
      const col5 = c[5] && c[5].v != null ? Number(String(c[5].v).replace(",", ".")) : null;
      const col6Text = c[6] && c[6].v != null ? String(c[6].v).trim() : "";
      const col5Text = c[5] && c[5].v != null ? String(c[5].v).trim() : "";

      if (nota == null || Number.isNaN(nota) || nota < 0 || nota > 10) continue;

      const risoVal = yearNum >= 2025 && col4 != null && !Number.isNaN(col4) && col4 >= 0 && col4 <= 10 ? col4 : null;
      const lacreVal = yearNum >= 2025 && col5 != null && !Number.isNaN(col5) && col5 >= 0 && col5 <= 10 ? col5 : null;
      const idadeVal = yearNum <= 2024 && col4 != null && !Number.isNaN(col4) && col4 >= 0 && col4 <= (yearNum === 2022 ? 10 : 18) ? col4 : null;
      const rawReviewText = yearNum === 2024 ? col5Text : col6Text;
      // Na página da Bússola / IMDb, oculta o texto da review quando o autor tem "(Letterboxd)" ou é "Letterboxd"
      const reviewText = isLetterboxd ? "" : rawReviewText;

      votesList.push({
        id: `${dt.fullTs}|${idx}|${normKey(author)}`,
        rowIdx: idx,
        movie,
        year: dt.year,
        ts: dt.ts,
        fullTs: dt.fullTs || dt.ts,
        timeLabel: dt.timeLabel,
        author: author || "Anônimo",
        isLetterboxd,
        nota,
        riso: risoVal,
        lacre: lacreVal,
        idade: idadeVal,
        text: reviewText
      });

      const key = `${dt.year}|${movie}`;
      if (!map.has(key)) {
        map.set(key, {
          key,
          movie,
          year: dt.year,
          ts: dt.ts,
          dateLabel: dt.label,
          notaSum: 0, notaCnt: 0,
          risoSum: 0, risoCnt: 0,
          idadeSum: 0, idadeCnt: 0,
          lacreSum: 0, lacreCnt: 0
        });
      }
      const agg = map.get(key);
      if (dt.ts < agg.ts) {
        agg.ts = dt.ts;
        agg.dateLabel = dt.label;
      }
      agg.notaSum += nota;
      agg.notaCnt += 1;

      if (yearNum >= 2025) {
        if (risoVal != null) {
          agg.risoSum += risoVal;
          agg.risoCnt += 1;
        }
        if (lacreVal != null) {
          agg.lacreSum += lacreVal;
          agg.lacreCnt += 1;
        }
      } else if (yearNum <= 2024) {
        const maxIdade = yearNum === 2022 ? 10 : 18;
        if (col4 != null && !Number.isNaN(col4) && col4 >= 0 && col4 <= maxIdade) {
          agg.idadeSum += col4;
          agg.idadeCnt += 1;
        }
      }
    }

    const movies = [];
    for (const agg of map.values()) {
      const nota = agg.notaCnt ? agg.notaSum / agg.notaCnt : 0;
      const riso = agg.risoCnt ? agg.risoSum / agg.risoCnt : null;
      const idade = agg.idadeCnt ? agg.idadeSum / agg.idadeCnt : null;
      const idade18 = idade != null ? (Number(agg.year) === 2022 ? 8 + idade : idade) : null;
      const lacre = agg.lacreCnt ? agg.lacreSum / agg.lacreCnt : null;
      let quad = null;
      if (riso != null) quad = getQuadrant(nota, riso, 5);
      else if (idade18 != null) quad = getQuadrant(nota, idade18, 13);
      movies.push({
        key: agg.key,
        movie: agg.movie,
        year: agg.year,
        ts: agg.ts,
        dateLabel: agg.dateLabel,
        nota,
        riso,
        idade,
        idade18,
        lacre,
        votes: agg.notaCnt,
        quad
      });
    }

    const lastVote = votesList[votesList.length - 1];
    const dataHash = `${votesList.length}|${movies.length}|${lastVote ? `${lastVote.id}:${lastVote.nota}:${lastVote.riso}:${lastVote.lacre}:${lastVote.text.length}` : ""}`;
    return { movies, votesList, dataHash };
  }

  function fetchSheetJsonp() {
    return new Promise((resolve, reject) => {
      const s = document.createElement("script");
      window.__ovavatImdbChartCb = res => {
        s.remove();
        if (res && res.table) resolve(parseGvizTable(res.table));
        else reject(new Error("Erro"));
      };
      s.onerror = () => { s.remove(); reject(new Error("Rede")); };
      s.src = `${IMDB_GVIZ_JSONP_URL}&_t=${Date.now()}`;
      document.head.appendChild(s);
    });
  }

  async function loadSheet(force = false) {
    if (st.loaded && !force) return { changed: false, movies: st.allMovies };
    if (st.loadingPromise && !force) return st.loadingPromise;

    st.loadingPromise = (async () => {
      let parsed = { movies: [], votesList: [], dataHash: "" };
      try {
        const r = await fetch(`https://docs.google.com/spreadsheets/d/${IMDB_SHEET_ID}/gviz/tq?tqx=out:json&_t=${Date.now()}`, { cache: "no-store" });
        const txt = await r.text();
        const json = JSON.parse(txt.slice(txt.indexOf("{"), txt.lastIndexOf("}") + 1));
        parsed = parseGvizTable(json.table);
      } catch (_) {
        parsed = await fetchSheetJsonp();
      }
      const changed = !st.loaded || parsed.dataHash !== st.dataHash;
      st.allMovies = parsed.movies;
      st.votesList = parsed.votesList;
      st.dataHash = parsed.dataHash;
      st.loaded = true;
      st.loadingPromise = null;

      // Remove votos otimistas que já chegaram oficialmente na planilha
      if (st.optimisticVotes.length) {
        st.optimisticVotes = st.optimisticVotes.filter(ov => {
          const existsInSheet = st.votesList.some(
            v => normKey(v.movie) === normKey(ov.movie) && normKey(v.author) === normKey(ov.author)
          );
          return !existsInSheet && Date.now() - ov.createdAt < 120000;
        });
      }

      return { changed, movies: st.allMovies };
    })();

    return st.loadingPromise;
  }

  // ==================== POSTERS ====================
  function getCachedPoster(movie) {
    try {
      if (typeof state !== "undefined" && state.posterMemoryCache && state.posterMemoryCache[movie]) {
        return state.posterMemoryCache[movie];
      }
    } catch (_) {}
    if (st.posterCache[movie]) return st.posterCache[movie];
    if (window.OVAVAT_POSTERS && window.OVAVAT_POSTERS[movie]) return window.OVAVAT_POSTERS[movie];
    return null;
  }

  function initPosterCache() {
    try {
      const raw = localStorage.getItem(IMDB_POSTER_CACHE_KEY);
      if (raw) Object.assign(st.posterCache, JSON.parse(raw));
    } catch (_) {}
    if (window.OVAVAT_POSTERS) Object.assign(st.posterCache, window.OVAVAT_POSTERS);
  }

  async function resolveImdbPoster(movie) {
    const cached = getCachedPoster(movie);
    if (cached) return cached;
    if (typeof resolveMoviePoster === "function") {
      try {
        const url = await resolveMoviePoster(movie);
        if (url) {
          st.posterCache[movie] = url;
          return url;
        }
      } catch (_) {}
    }
    return "assets/icon.jpg";
  }

  // ==================== SELETOR DE ANO ====================
  function getLatestModernYear() {
    const years = st.allMovies
      .map(m => Number(m.year))
      .filter(y => Number.isFinite(y) && y >= 2025);
    return years.length ? Math.max(...years) : Math.max(2026, new Date().getFullYear());
  }

  function getYearPillLabel(year) {
    if (year === "all") return `2025–${getLatestModernYear()}`;
    if (year === "all_idade") return "2022–2024";
    if (year === "all_years") return "Todos (Geral)";
    return String(year);
  }

  function renderYearPickerModal() {
    const topWrap = document.getElementById("imdb-year-top-wrap");
    const modernGrid = document.getElementById("imdb-year-grid-modern");
    const legacyDivider = document.getElementById("imdb-year-legacy-divider");
    const legacyGrid = document.getElementById("imdb-year-grid-legacy");
    const pillLabel = document.getElementById("imdb-year-pill-label");
    if (pillLabel) pillLabel.textContent = getYearPillLabel(st.selectedYear);

    const allYears = Array.from(new Set(st.allMovies.map(m => m.year)))
      .filter(Boolean)
      .sort((a, b) => Number(b) - Number(a));
    const modernYears = allYears.filter(y => Number(y) >= 2025);
    const legacyYears = allYears.filter(y => Number(y) < 2025);
    const latestYear = getLatestModernYear();

    if (topWrap) {
      topWrap.innerHTML = `<button type="button" class="rate-name-chip imdb-year-top-btn${st.selectedYear === "all_years" ? " active" : ""}" data-year="all_years"><span>Todos (Geral)</span><span class="imdb-year-chip-sub">Somente lista • sem gráfico</span></button>`;
    }

    if (modernGrid) {
      const modernHtml = modernYears
        .map(y => `<button type="button" class="rate-name-chip${st.selectedYear === y ? " active" : ""}" data-year="${y}">${y}</button>`)
        .join("");
      const allHtml = `<button type="button" class="rate-name-chip imdb-year-all-chip${st.selectedYear === "all" ? " active" : ""}" data-year="all">Todos (2025–${latestYear})</button>`;
      modernGrid.innerHTML = modernHtml + allHtml;
    }

    if (legacyGrid && legacyDivider) {
      if (legacyYears.length) {
        legacyDivider.classList.remove("hidden");
        legacyGrid.classList.remove("hidden");
        const legacyItems = legacyYears
          .map(y => `<button type="button" class="rate-name-chip${st.selectedYear === y ? " active" : ""}" data-year="${y}">${y}</button>`)
          .join("");
        const allIdadeBtn = `<button type="button" class="rate-name-chip imdb-year-all-chip${st.selectedYear === "all_idade" ? " active" : ""}" data-year="all_idade">Todos (2022–2024)</button>`;
        legacyGrid.innerHTML = legacyItems + allIdadeBtn;
      } else {
        legacyDivider.classList.add("hidden");
        legacyGrid.classList.add("hidden");
      }
    }

    document.querySelectorAll("#modal-imdb-year .rate-name-chip").forEach(btn => {
      btn.addEventListener("click", () => {
        selectYear(btn.dataset.year);
        document.getElementById("modal-imdb-year")?.classList.add("hidden");
      });
    });
  }

  function selectYear(year, keepSelectionKey = null) {
    const prevMode = getYearMode(st.selectedYear);
    st.selectedYear = year;
    st.selectedQuad = "all";
    st.selectedMovieKey = keepSelectionKey;
    setQuadPaletteOpen(false);

    document.querySelectorAll("#imdb-view .quad-chip").forEach(b => {
      b.classList.toggle("active", b.dataset.quad === "all");
    });
    syncQuadBarColorState();

    const mode = getYearMode(year);
    if (mode === "all_nota") {
      st.sortBy = "nota";
      st.sortDir = "desc";
      st.mobileMetric = "nota";
    } else if (prevMode === "all_nota") {
      st.sortBy = "date";
      st.sortDir = "desc";
      st.mobileMetric = "nota";
    } else if (isIdadeMode(mode)) {
      if (st.sortBy === "riso" || st.sortBy === "lacre") {
        st.sortBy = "date";
        st.sortDir = "desc";
      }
      if (st.mobileMetric === "riso" || st.mobileMetric === "lacre") {
        st.mobileMetric = "nota";
      }
    } else if (mode === "riso") {
      if (st.sortBy === "idade") {
        st.sortBy = "date";
        st.sortDir = "desc";
      }
      if (st.mobileMetric === "idade") {
        st.mobileMetric = "nota";
      }
    }

    renderYearPickerModal();
    renderSortAndTableHeader();
    renderAll();
  }

  function renderSortAndTableHeader() {
    const mode = getYearMode();
    const sortEl = document.getElementById("imdb-sort-pills");
    const headMetrics = document.getElementById("imdb-list-head-metrics");
    const tableCard = document.getElementById("imdb-table-card");

    let cols = 3;
    let sortOptions = [
      { key: "date", label: "Data", title: "Data" },
      { key: "nota", label: "⭐", title: "Nota" },
      { key: "riso", label: "😂", title: "Risômetro" },
      { key: "lacre", label: "🏳️‍🌈", title: "Lacrômetro" }
    ];
    let headHtml = `<span data-metric="nota" title="Nota">⭐</span><span data-metric="riso" title="Risômetro">😂</span><span class="head-metric-slash" aria-hidden="true">/</span><span data-metric="lacre" title="Lacrômetro">🏳️‍🌈</span>`;

    if (mode === "all_nota") {
      cols = 1;
      sortOptions = [
        { key: "date", label: "Data", title: "Data" },
        { key: "nota", label: "⭐", title: "Nota" }
      ];
      headHtml = `<span data-metric="nota" title="Nota">⭐</span>`;
    } else if (isIdadeMode(mode)) {
      cols = 2;
      sortOptions = [
        { key: "date", label: "Data", title: "Data" },
        { key: "nota", label: "⭐", title: "Nota" },
        { key: "idade", label: "🔞", title: "Idade" }
      ];
      headHtml = `<span data-metric="nota" title="Nota">⭐</span><span data-metric="idade" title="Idade">🔞</span>`;
    }

    if (tableCard) {
      tableCard.style.setProperty("--metric-cols", String(cols));
      tableCard.dataset.mode = mode === "all_nota" ? "all_nota" : (isIdadeMode(mode) ? "idade" : "riso");
      tableCard.dataset.mobileMetric = st.mobileMetric || "nota";
    }
    if (headMetrics) headMetrics.innerHTML = headHtml;

    if (sortEl) {
      sortEl.innerHTML = sortOptions
        .map(opt => {
          const isSortActive = opt.key === st.sortBy;
          const isMetricActive = opt.key !== "date" && opt.key === st.mobileMetric;
          const txt = isSortActive ? `${opt.label} ${st.sortDir === "desc" ? "↓" : "↑"}` : opt.label;
          const cls = `sort-pill${isSortActive ? " active" : ""}${isMetricActive ? " is-metric-active" : ""}`;
          return `<button type="button" class="${cls}" data-sort="${opt.key}" title="${opt.title}" aria-label="Ordenar por ${opt.title}">${txt}</button>`;
        })
        .join("");

      sortEl.querySelectorAll(".sort-pill").forEach(btn => {
        btn.addEventListener("click", () => {
          const field = btn.dataset.sort;
          const isMobile = window.matchMedia("(max-width: 600px)").matches;

          if (field === "date") {
            if (st.sortBy === "date") {
              st.sortDir = st.sortDir === "desc" ? "asc" : "desc";
            } else {
              st.sortBy = "date";
              st.sortDir = "desc";
            }
          } else if (isMobile) {
            if (st.mobileMetric !== field) {
              st.mobileMetric = field;
              if (st.sortBy !== "date") {
                st.sortBy = field;
                st.sortDir = "desc";
              }
            } else if (st.sortBy !== field) {
              st.sortBy = field;
              st.sortDir = "desc";
            } else {
              st.sortDir = st.sortDir === "desc" ? "asc" : "desc";
            }
          } else {
            if (st.sortBy === field) {
              st.sortDir = st.sortDir === "desc" ? "asc" : "desc";
            } else {
              st.sortBy = field;
              st.sortDir = "desc";
            }
            st.mobileMetric = field;
          }

          renderSortAndTableHeader();
          renderList();
        });
      });
    }
  }

  // ==================== FILTROS & RENDERIZAÇÃO ====================
  function getFilteredMovies() {
    const q = normKey(st.search);
    const mode = getYearMode();
    const is3d = mode === "riso" && st.chartMode === "3d";
    return st.allMovies.filter(m => {
      if (!matchesSelectedYear(m)) return false;
      if (!is3d && mode !== "all_nota" && st.selectedQuad !== "all" && getActiveMovieQuad(m, mode) !== st.selectedQuad) return false;
      if (q && !normKey(m.movie).includes(q)) return false;
      return true;
    });
  }

  function getViewportBounds() {
    const mode = getYearMode();
    if (mode === "idade") {
      if (st.selectedQuad === "tr") return { minX: 4.8, maxX: 10.2, minY: 12.8, maxY: 18.4 };
      if (st.selectedQuad === "tl") return { minX: -0.2, maxX: 5.2, minY: 12.8, maxY: 18.4 };
      if (st.selectedQuad === "br") return { minX: 4.8, maxX: 10.2, minY: 7.6, maxY: 13.2 };
      if (st.selectedQuad === "bl") return { minX: -0.2, maxX: 5.2, minY: 7.6, maxY: 13.2 };
      return { minX: 0, maxX: 10, minY: 7.5, maxY: 18.5 };
    }
    if (st.selectedQuad === "tr") return { minX: 4.8, maxX: 10.2, minY: 4.8, maxY: 10.2 };
    if (st.selectedQuad === "tl") return { minX: -0.2, maxX: 5.2, minY: 4.8, maxY: 10.2 };
    if (st.selectedQuad === "br") return { minX: 4.8, maxX: 10.2, minY: -0.2, maxY: 5.2 };
    if (st.selectedQuad === "bl") return { minX: -0.2, maxX: 5.2, minY: -0.2, maxY: 5.2 };
    return { minX: 0, maxX: 10, minY: 0, maxY: 10 };
  }

  function mapCoords(xVal, yVal, bounds) {
    const W = 320, H = 320;
    const x = ((xVal - bounds.minX) / (bounds.maxX - bounds.minX)) * W;
    const y = H - ((yVal - bounds.minY) / (bounds.maxY - bounds.minY)) * H;
    return { x, y };
  }

  function project3dPoint(nx, ny, nz, cx, cy, scale) {
    // Rotação orbital: Yaw (Y) → Pitch (X)
    const cyaw = Math.cos(cam3d.yaw);
    const syaw = Math.sin(cam3d.yaw);
    const cpitch = Math.cos(cam3d.pitch);
    const spitch = Math.sin(cam3d.pitch);

    const x1 = nx * cyaw - nz * syaw;
    const z1 = nx * syaw + nz * cyaw;
    const y2 = ny * cpitch - z1 * spitch;
    const z2 = ny * spitch + z1 * cpitch;

    const camDist = 3.9;
    const persp = camDist / (camDist - z2);
    return {
      sx: cx + x1 * scale * persp,
      sy: cy - y2 * scale * persp,
      z: z2,
      persp
    };
  }

  function stop3dLoop() {
    if (cam3d.rafId) {
      cancelAnimationFrame(cam3d.rafId);
      cam3d.rafId = null;
    }
  }

  function drawCompass3dFrame() {
    const canvas = document.getElementById("imdb-compass-3d-canvas");
    const wrap = document.getElementById("imdb-compass-3d-wrap");
    if (!canvas || !wrap || wrap.classList.contains("hidden")) {
      stop3dLoop();
      return;
    }

    const rect = wrap.getBoundingClientRect();
    const width = Math.max(240, rect.width || 320);
    const height = Math.max(240, rect.height || 320);
    const dpr = Math.min(2.5, window.devicePixelRatio || 1);
    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    const cx = width * 0.5 + cam3d.panX;
    const cy = height * 0.52 + cam3d.panY;
    const scale = Math.min(width, height) * 0.295 * cam3d.zoom;

    const proj = (x, y, z) => project3dPoint(x, y, z, cx, cy, scale);

    // 1. Arestas do cubo [-1, 1]^3
    const corners = [
      [-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1],
      [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]
    ].map(([x, y, z]) => proj(x, y, z));

    const edges = [
      [0, 1], [1, 2], [2, 3], [3, 0],
      [4, 5], [5, 6], [6, 7], [7, 4],
      [0, 4], [1, 5], [2, 6], [3, 7]
    ];

    // Grade sutil no piso (y = -1)
    ctx.strokeStyle = isDark ? "rgba(255,255,255,0.06)" : "rgba(60,60,67,0.08)";
    ctx.lineWidth = 1;
    for (const v of [-0.6, -0.2, 0.2, 0.6]) {
      const a = proj(v, -1, -1), b = proj(v, -1, 1);
      ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.lineTo(b.sx, b.sy); ctx.stroke();
      const c = proj(-1, -1, v), d = proj(1, -1, v);
      ctx.beginPath(); ctx.moveTo(c.sx, c.sy); ctx.lineTo(d.sx, d.sy); ctx.stroke();
    }

    // Arestas externas do cubo (traseiras mais suaves, dianteiras mais nítidas)
    for (const [i, j] of edges) {
      const avgZ = (corners[i].z + corners[j].z) * 0.5;
      ctx.strokeStyle = isDark
        ? `rgba(255,255,255,${avgZ > 0 ? 0.24 : 0.11})`
        : `rgba(60,60,67,${avgZ > 0 ? 0.26 : 0.12})`;
      ctx.lineWidth = avgZ > 0 ? 1.25 : 0.9;
      ctx.beginPath();
      ctx.moveTo(corners[i].sx, corners[i].sy);
      ctx.lineTo(corners[j].sx, corners[j].sy);
      ctx.stroke();
    }

    // 2. Eixos centrais passando pelo centro (5, 5, 5) coloridos por métrica
    const axesDef = [
      { a: [-1.12, 0, 0], b: [1.12, 0, 0], color: isDark ? "rgba(74,222,128,0.55)" : "rgba(34,197,94,0.62)", low: "RUIM 👽", high: "BOM 👹" },
      { a: [0, -1.12, 0], b: [0, 1.12, 0], color: isDark ? "rgba(96,165,250,0.58)" : "rgba(59,130,246,0.62)", low: "NEM RI 😐", high: "EU RI 😂" },
      { a: [0, 0, -1.12], b: [0, 0, 1.12], color: isDark ? "rgba(244,114,182,0.58)" : "rgba(219,39,119,0.58)", low: "RAIZ 🇻🇦", high: "LACROU 🏳️‍🌈" }
    ];

    for (const ax of axesDef) {
      const p1 = proj(ax.a[0], ax.a[1], ax.a[2]);
      const p2 = proj(ax.b[0], ax.b[1], ax.b[2]);
      ctx.strokeStyle = ax.color;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(p1.sx, p1.sy);
      ctx.lineTo(p2.sx, p2.sy);
      ctx.stroke();
    }

    // 3. Filmes do período com Nota + Risômetro + Lacrômetro
    const yearMovies = st.allMovies.filter(
      m => matchesSelectedYear(m) && m.nota != null && m.riso != null && m.lacre != null
    );
    const visibleSet = new Set(getFilteredMovies().map(m => m.key));
    const selectedObj = yearMovies.find(m => m.key === st.selectedMovieKey) || null;

    // Linhas pontilhadas de projeção do filme selecionado até o piso e eixos
    if (selectedObj) {
      const sx = (selectedObj.nota - 5) / 5;
      const sy = (selectedObj.riso - 5) / 5;
      const sz = (selectedObj.lacre - 5) / 5;
      const pDot = proj(sx, sy, sz);
      const pFloor = proj(sx, -1, sz);
      const pBack = proj(sx, sy, -1);
      const pLeft = proj(-1, sy, sz);

      ctx.save();
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = isDark ? "rgba(216,130,236,0.72)" : "rgba(173,57,194,0.68)";
      ctx.lineWidth = 1.3;
      [pFloor, pBack, pLeft].forEach(pTarget => {
        ctx.beginPath();
        ctx.moveTo(pDot.sx, pDot.sy);
        ctx.lineTo(pTarget.sx, pTarget.sy);
        ctx.stroke();
      });
      ctx.restore();
    }

    // Projeta e ordena por profundidade (mais fundo primeiro)
    const projected = yearMovies.map(m => {
      const nx = (m.nota - 5) / 5;
      const ny = (m.riso - 5) / 5;
      const nz = (m.lacre - 5) / 5;
      const p = proj(nx, ny, nz);
      return { m, sx: p.sx, sy: p.sy, z: p.z, persp: p.persp };
    });
    projected.sort((a, b) => a.z - b.z);
    cam3d.projectedPoints = projected;

    // 4. Desenha esferas 3D com percepção de profundidade (ao dar zoom, os pontos se afastam mais do que crescem)
    const zoomRadiusFactor = 0.78 + 0.22 * cam3d.zoom;
    for (const item of projected) {
      const isSel = item.m.key === st.selectedMovieKey;
      const isDim = !visibleSet.has(item.m.key) && !isSel;
      const baseR = (isSel ? 7.2 : 4.9) * zoomRadiusFactor;
      const r = Math.max(3.2, baseR * item.persp);
      const depthAlpha = isDim ? 0.18 : (0.58 + 0.42 * ((item.z + 1.4) / 2.8));

      ctx.save();
      ctx.globalAlpha = Math.min(1, Math.max(0.16, depthAlpha));

      if (isSel) {
        // Halo pulsante roxo Ovavat
        ctx.beginPath();
        ctx.arc(item.sx, item.sy, r + 5.5, 0, Math.PI * 2);
        ctx.strokeStyle = isDark ? "rgba(216,130,236,0.75)" : "rgba(173,57,194,0.65)";
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      const [cr, cg, cb] = isSel ? [173, 57, 194] : getNotaRgbTuple(item.m.nota);
      const grad = ctx.createRadialGradient(
        item.sx - r * 0.32,
        item.sy - r * 0.32,
        r * 0.12,
        item.sx,
        item.sy,
        r
      );
      grad.addColorStop(0, `rgb(${Math.min(255, cr + 70)},${Math.min(255, cg + 70)},${Math.min(255, cb + 70)})`);
      grad.addColorStop(0.65, `rgb(${cr},${cg},${cb})`);
      grad.addColorStop(1, `rgb(${Math.max(0, cr - 45)},${Math.max(0, cg - 45)},${Math.max(0, cb - 45)})`);

      ctx.beginPath();
      ctx.arc(item.sx, item.sy, r, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.strokeStyle = isSel ? "#FFFFFF" : (isDark ? "rgba(0,0,0,0.55)" : "rgba(255,255,255,0.88)");
      ctx.lineWidth = isSel ? 2.1 : 1.25;
      ctx.stroke();
      ctx.restore();
    }

    // 5. Rótulos dos 6 polos dos eixos (sempre na frente e legíveis)
    ctx.font = "800 9.5px Inter, -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const labelColor = isDark ? "rgba(242,242,247,0.9)" : "rgba(28,28,30,0.82)";
    const labelStroke = isDark ? "rgba(18,18,22,0.85)" : "rgba(255,255,255,0.9)";

    for (const ax of axesDef) {
      const pLow = proj(ax.a[0] * 1.15, ax.a[1] * 1.15, ax.a[2] * 1.15);
      const pHigh = proj(ax.b[0] * 1.15, ax.b[1] * 1.15, ax.b[2] * 1.15);
      [
        { pt: pLow, txt: ax.low },
        { pt: pHigh, txt: ax.high }
      ].forEach(({ pt, txt }) => {
        const lx = Math.min(width - 36, Math.max(36, pt.sx));
        const ly = Math.min(height - 14, Math.max(26, pt.sy));
        ctx.save();
        ctx.globalAlpha = pt.z > -0.6 ? 0.96 : 0.62;
        ctx.lineWidth = 3.2;
        ctx.strokeStyle = labelStroke;
        ctx.strokeText(txt, lx, ly);
        ctx.fillStyle = labelColor;
        ctx.fillText(txt, lx, ly);
        ctx.restore();
      });
    }
  }

  function start3dAnimationIfNeeded() {
    if (cam3d.rafId) return;
    function step() {
      const wrap = document.getElementById("imdb-compass-3d-wrap");
      if (!wrap || wrap.classList.contains("hidden")) {
        cam3d.rafId = null;
        return;
      }
      if (!cam3d.dragging && !cam3d.pinching) {
        cam3d.yaw += cam3d.velYaw;
        cam3d.pitch = Math.max(-1.25, Math.min(1.25, cam3d.pitch + cam3d.velPitch));
        cam3d.velYaw *= 0.91;
        cam3d.velPitch *= 0.91;
      }
      const zoomDiff = cam3d.targetZoom - cam3d.zoom;
      if (Math.abs(zoomDiff) > 0.001) {
        cam3d.zoom += zoomDiff * 0.24;
      } else {
        cam3d.zoom = cam3d.targetZoom;
      }
      const panXDiff = cam3d.targetPanX - cam3d.panX;
      const panYDiff = cam3d.targetPanY - cam3d.panY;
      if (Math.abs(panXDiff) > 0.2) cam3d.panX += panXDiff * 0.24;
      else cam3d.panX = cam3d.targetPanX;
      if (Math.abs(panYDiff) > 0.2) cam3d.panY += panYDiff * 0.24;
      else cam3d.panY = cam3d.targetPanY;

      drawCompass3dFrame();
      if (
        cam3d.dragging ||
        cam3d.pinching ||
        Math.abs(cam3d.velYaw) > 0.0005 ||
        Math.abs(cam3d.velPitch) > 0.0005 ||
        Math.abs(cam3d.targetZoom - cam3d.zoom) > 0.001 ||
        Math.abs(cam3d.targetPanX - cam3d.panX) > 0.2 ||
        Math.abs(cam3d.targetPanY - cam3d.panY) > 0.2
      ) {
        cam3d.rafId = requestAnimationFrame(step);
      } else {
        cam3d.rafId = null;
      }
    }
    cam3d.rafId = requestAnimationFrame(step);
  }

  function selectNearest3dMovieAtPointer(clientX, clientY) {
    const wrap = document.getElementById("imdb-compass-3d-wrap");
    if (!wrap) return;
    const rect = wrap.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;

    // Busca do ponto mais próximo da câmera (final do array) para trás
    let best = null;
    let bestDist = 28;
    for (let i = cam3d.projectedPoints.length - 1; i >= 0; i--) {
      const item = cam3d.projectedPoints[i];
      const d = Math.hypot(item.sx - px, item.sy - py);
      if (d < bestDist) {
        bestDist = d;
        best = item.m;
      }
    }
    if (best) {
      st.selectedMovieKey = best.key;
      drawCompass3dFrame();
      renderInspector(best);
      document.querySelectorAll("#imdb-movies-list .movie-row").forEach(el => {
        el.classList.toggle("is-selected", el.dataset.key === best.key);
      });
    }
  }

  function renderCompass() {
    const mode = getYearMode();
    const quadRow = document.getElementById("imdb-quad-filter-row");
    const quadFilterBar = quadRow?.querySelector(".quad-filter-bar");
    const badge3d = document.getElementById("imdb-3d-active-badge");
    const stageShell = document.getElementById("imdb-compass-stage-shell");
    const wrap3d = document.getElementById("imdb-compass-3d-wrap");
    const inspector = document.getElementById("imdb-compass-inspector");
    const legacyNote = document.getElementById("imdb-compass-legacy-note");
    const axisTop = document.getElementById("imdb-axis-top-label");
    const axisBottom = document.getElementById("imdb-axis-bottom-label");
    const axisLeft = document.getElementById("imdb-axis-left-label");
    const axisRight = document.getElementById("imdb-axis-right-label");
    const actionsGroup = document.getElementById("imdb-quad-actions-group");
    const titleEl = document.getElementById("imdb-compass-title");

    if (titleEl) {
      titleEl.textContent = mode === "all_nota" ? "Todos os Filmes" : "Bússola de Filmes";
    }

    if (mode === "all_nota") {
      stop3dLoop();
      quadRow?.classList.add("hidden");
      stageShell?.classList.add("hidden");
      wrap3d?.classList.add("hidden");
      inspector?.classList.add("hidden");
      legacyNote?.classList.add("hidden");
      return;
    }

    const idadeFlag = isIdadeMode(mode);
    // Se trocar pra anos pré-2025 (Idade), desliga o modo 3D automaticamente
    if (idadeFlag && st.chartMode === "3d") {
      st.chartMode = "2d";
    }
    const is3d = !idadeFlag && st.chartMode === "3d";

    quadRow?.classList.remove("hidden");
    inspector?.classList.remove("hidden");
    legacyNote?.classList.add("hidden");

    if (actionsGroup) {
      actionsGroup.classList.toggle("hidden", idadeFlag);
    }
    if (is3d && st.quadPaletteOpen) {
      setQuadPaletteOpen(false);
    }
    if (quadFilterBar) quadFilterBar.classList.toggle("hidden", is3d);
    if (badge3d) badge3d.classList.toggle("hidden", !is3d);
    syncQuadBarColorState();
    updateAxesModalUI();

    if (is3d) {
      if (stageShell && !stageShell.classList.contains("hidden")) {
        const measuredH = stageShell.getBoundingClientRect().height;
        if (measuredH > 100) st.last2dStageHeight = measuredH;
      }
      stageShell?.classList.add("hidden");
      if (wrap3d) {
        if (st.last2dStageHeight > 100) {
          wrap3d.style.height = `${st.last2dStageHeight}px`;
          wrap3d.style.aspectRatio = "auto";
        }
        wrap3d.classList.remove("hidden");
      }
      const yearMovies3d = st.allMovies.filter(
        m => matchesSelectedYear(m) && m.nota != null && m.riso != null && m.lacre != null
      );
      const selectedObj3d = yearMovies3d.find(m => m.key === st.selectedMovieKey) || null;
      drawCompass3dFrame();
      renderInspector(selectedObj3d);
      return;
    }

    stop3dLoop();
    wrap3d?.classList.add("hidden");
    stageShell?.classList.remove("hidden");

    if (idadeFlag) {
      if (axisLeft) axisLeft.textContent = "RUIM 👽";
      if (axisRight) axisRight.textContent = "BOM 👹";
      if (axisTop) axisTop.textContent = "DE ADULTO 🔞";
      if (axisBottom) axisBottom.textContent = "INFANTIL 👶";
    } else {
      const metaX = AXIS_META[st.axisX] || AXIS_META.nota;
      const metaY = AXIS_META[st.axisY] || AXIS_META.riso;
      if (axisLeft) axisLeft.textContent = metaX.low;
      if (axisRight) axisRight.textContent = metaX.high;
      if (axisBottom) axisBottom.textContent = metaY.low;
      if (axisTop) axisTop.textContent = metaY.high;
    }

    const svg = document.getElementById("imdb-compass-svg");
    if (!svg) return;
    const bounds = getViewportBounds();
    const W = 320, H = 320;
    const yMid = mode === "idade" ? 13 : 5;
    const mid = mapCoords(5, yMid, bounds);

    const yearMovies = st.allMovies.filter(
      m => matchesSelectedYear(m) && getMovieXVal(m, mode) != null && getMovieYVal(m, mode) != null
    );
    const visibleSet = new Set(getFilteredMovies().map(m => m.key));

    let markup = `
      <rect class="q-tl" x="0" y="0" width="${Math.max(0, mid.x)}" height="${Math.max(0, mid.y)}"></rect>
      <rect class="q-tr" x="${Math.max(0, mid.x)}" y="0" width="${Math.max(0, W - mid.x)}" height="${Math.max(0, mid.y)}"></rect>
      <rect class="q-bl" x="0" y="${Math.max(0, mid.y)}" width="${Math.max(0, mid.x)}" height="${Math.max(0, H - mid.y)}"></rect>
      <rect class="q-br" x="${Math.max(0, mid.x)}" y="${Math.max(0, mid.y)}" width="${Math.max(0, W - mid.x)}" height="${Math.max(0, H - mid.y)}"></rect>
    `;

    for (const vx of [1, 2, 3, 4, 6, 7, 8, 9]) {
      const pt = mapCoords(vx, yMid, bounds);
      if (pt.x > 0 && pt.x < W) {
        markup += `<line class="compass-grid-line" x1="${pt.x}" y1="0" x2="${pt.x}" y2="${H}"></line>`;
      }
    }
    const yGridVals = mode === "idade" ? [8, 10, 12, 14, 16, 18] : [1, 2, 3, 4, 6, 7, 8, 9];
    for (const vy of yGridVals) {
      const pt = mapCoords(5, vy, bounds);
      if (pt.y > 0 && pt.y < H) {
        markup += `<line class="compass-grid-line" x1="0" y1="${pt.y}" x2="${W}" y2="${pt.y}"></line>`;
      }
    }

    if (mid.x >= 0 && mid.x <= W) {
      markup += `<line class="compass-axis-line" x1="${mid.x}" y1="0" x2="${mid.x}" y2="${H}"></line>`;
    }
    if (mid.y >= 0 && mid.y <= H) {
      markup += `<line class="compass-axis-line" x1="0" y1="${mid.y}" x2="${W}" y2="${mid.y}"></line>`;
    }

    for (const vx of [2, 4, 6, 8]) {
      const pt = mapCoords(vx, yMid, bounds);
      if (pt.x > 14 && pt.x < W - 14) {
        markup += `<text class="compass-tick-text" x="${pt.x}" y="${H - 6}" text-anchor="middle">${vx}</text>`;
      }
    }
    const yTicks = mode === "idade" ? [10, 12, 14, 16, 18] : [2, 4, 6, 8];
    for (const vy of yTicks) {
      const pt = mapCoords(5, vy, bounds);
      if (pt.y > 14 && pt.y < H - 14) {
        markup += `<text class="compass-tick-text" x="8" y="${pt.y + 3}">${vy}</text>`;
      }
    }

    const selectedObj = yearMovies.find(m => m.key === st.selectedMovieKey);
    if (selectedObj) {
      const sp = mapCoords(getMovieXVal(selectedObj, mode), getMovieYVal(selectedObj, mode), bounds);
      markup += `
        <line class="compass-crosshair" x1="${sp.x}" y1="0" x2="${sp.x}" y2="${H}"></line>
        <line class="compass-crosshair" x1="0" y1="${sp.y}" x2="${W}" y2="${sp.y}"></line>
      `;
    }

    const ordered = [...yearMovies].sort((a, b) => (a.key === st.selectedMovieKey ? 1 : b.key === st.selectedMovieKey ? -1 : 0));
    for (const m of ordered) {
      const pt = mapCoords(getMovieXVal(m, mode), getMovieYVal(m, mode), bounds);
      if (pt.x < -8 || pt.x > W + 8 || pt.y < -8 || pt.y > H + 8) continue;
      const isSel = m.key === st.selectedMovieKey;
      const isDim = !visibleSet.has(m.key) && !isSel;
      if (isSel) {
        markup += `<circle class="compass-dot-halo" cx="${pt.x.toFixed(1)}" cy="${pt.y.toFixed(1)}" r="11"></circle>`;
      }
      markup += `<circle class="compass-dot${isSel ? " is-selected" : ""}${isDim ? " is-dimmed" : ""}" data-key="${esc(m.key)}" cx="${pt.x.toFixed(1)}" cy="${pt.y.toFixed(1)}" r="${isSel ? 6.4 : 4.6}"></circle>`;
    }

    svg.innerHTML = markup;
    renderInspector(selectedObj || null);
  }

  function renderInspector(m) {
    const box = document.getElementById("imdb-compass-inspector");
    if (!box) return;
    const mode = getYearMode();
    if (!m) {
      box.classList.remove("has-selection");
      box.innerHTML = `<span class="inspector-placeholder">👆 Toque ou deslize o dedo nos pontos do gráfico para explorar</span>`;
      return;
    }

    box.classList.add("has-selection");
    const ranks = getGlobalRankMap();
    const rank = ranks.get(m.key);
    const activeQuad = getActiveMovieQuad(m, mode);
    const qColor = activeQuad ? QUAD_COLORS[activeQuad] : "#8E8E93";

    const idadeFlag = isIdadeMode(mode);
    const isScale10 = mode === "idade10";
    const idadeDisplay = isScale10 ? m.idade : m.idade18;
    const showYearInDate = st.selectedYear === "all" || st.selectedYear === "all_idade" || st.selectedYear === "all_years";
    const cols = idadeFlag ? 2 : 3;
    const metricsHtml = idadeFlag
      ? `
        <span class="heat-pill" data-metric="nota" style="${getNotaStyle(m.nota)}" title="Nota">${fmtDec(m.nota)}</span>
        <span class="heat-pill" data-metric="idade" style="${idadeDisplay != null ? getIdadeStyle(idadeDisplay, isScale10) : "background:var(--bg-tertiary);"}" title="Idade">${idadeDisplay != null ? fmtDec(idadeDisplay) : "—"}</span>
      `
      : `
        <span class="heat-pill" data-metric="nota" style="${getNotaStyle(m.nota)}" title="Nota">${fmtDec(m.nota)}</span>
        <span class="heat-pill" data-metric="riso" style="${m.riso != null ? getRisoStyle(m.riso) : "background:var(--bg-tertiary);"}" title="Risômetro">${m.riso != null ? fmtDec(m.riso) : "—"}</span>
        <span class="heat-pill" data-metric="lacre" style="${m.lacre != null ? getLacreStyle(m.lacre) : "background:var(--bg-tertiary);"}" title="Lacrômetro">${m.lacre != null ? fmtDec(m.lacre) : "—"}</span>
      `;

    const imgId = "imdb-inspector-poster-img";
    const cachedUrl = getCachedPoster(m.movie) || "assets/icon.jpg";
    box.innerHTML = `
      <img id="${imgId}" class="inspector-poster" src="${cachedUrl}" alt="${esc(m.movie)}" referrerpolicy="no-referrer" />
      <div class="inspector-info">
        <span class="inspector-title">${esc(m.movie)}</span>
        <span class="inspector-meta">
          <span class="movie-row-qdot" style="background:${qColor};"></span>
          <span>${esc(m.dateLabel)}${showYearInDate ? ` ${m.year}` : ""}</span>
          ${buildRankBadgeHtml(rank)}
        </span>
      </div>
      <div class="inspector-metrics${mode === "riso" ? " is-riso-layout" : " is-idade-layout"}" style="--metric-cols:${cols};">
        ${metricsHtml}
      </div>
    `;
    if (!getCachedPoster(m.movie)) {
      resolveImdbPoster(m.movie).then(url => {
        const el = document.getElementById(imgId);
        if (el && st.selectedMovieKey === m.key && url) el.src = url;
      });
    }
  }

  function hasCompletedDailyGameToday() {
    try {
      if (typeof state !== "undefined" && Boolean(state.completed)) {
        return true;
      }
      const todayIso =
        (typeof state !== "undefined" && state.todayStr) ||
        (typeof getBrazilDateParts === "function" ? getBrazilDateParts().iso : "");
      if (!todayIso) return false;
      const rawDaily = localStorage.getItem("ovavat_daily_v1");
      if (rawDaily) {
        const parsed = JSON.parse(rawDaily);
        if (parsed && parsed.date === todayIso && parsed.completed === true) {
          return true;
        }
      }
      if (typeof getStats === "function" && getStats()?.lastCompletedDate === todayIso) {
        return true;
      }
    } catch (_) {}
    return false;
  }

  function buildImdbDvdReviewsHtml(movieObj) {
    if (!hasCompletedDailyGameToday()) {
      return `
        <div class="imdb-reviews-locked-card">
          <div class="imdb-reviews-locked-icon" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
              <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
            </svg>
          </div>
          <strong class="imdb-reviews-locked-title">Reviews bloqueadas</strong>
          <p class="imdb-reviews-locked-desc">Jogue o desafio diário de hoje para liberar as reviews dos filmes.</p>
          <button type="button" class="ios-btn-primary imdb-reviews-play-btn">Jogar desafio de hoje</button>
        </div>
      `;
    }

    const targetMovie = normKey(movieObj.movie);
    const targetYear = String(movieObj.year || "");
    const yearNum = Number(targetYear);
    const isScale10Idade = yearNum === 2022;

    const votes = st.votesList.filter(
      v => normKey(v.movie) === targetMovie && (!targetYear || String(v.year) === targetYear)
    );

    if (!votes.length) {
      return `<p class="leaderboard-empty" style="margin:6px 0;">Nenhuma avaliação registrada para este filme.</p>`;
    }

    // Ordena da maior nota para a menor (desempate: quem escreveu review primeiro, depois ordem alfabética)
    const sorted = [...votes].sort((a, b) => {
      if (Math.abs(b.nota - a.nota) > 1e-6) return b.nota - a.nota;
      const aHas = a.text ? 1 : 0;
      const bHas = b.text ? 1 : 0;
      if (bHas !== aHas) return bHas - aHas;
      return a.author.localeCompare(b.author, "pt-BR", { sensitivity: "base" });
    });

    const isModern = yearNum >= 2025;
    const colsClass = isModern ? "cols-3" : "cols-2";

    const itemsHtml = sorted
      .map(v => {
        let pillsHtml = `<span class="rate-live-pill" style="${getNotaStyle(v.nota)}" title="Nota">⭐ ${fmtIntOrDec(v.nota)}</span>`;
        if (isModern) {
          pillsHtml += v.riso != null
            ? `<span class="rate-live-pill" style="${getRisoStyle(v.riso)}" title="Risômetro">😂 ${fmtIntOrDec(v.riso)}</span>`
            : `<span class="rate-live-pill is-empty">—</span>`;
          pillsHtml += v.lacre != null
            ? `<span class="rate-live-pill" style="${getLacreStyle(v.lacre)}" title="Lacrômetro">🏳️‍🌈 ${fmtIntOrDec(v.lacre)}</span>`
            : `<span class="rate-live-pill is-empty">—</span>`;
        } else if (v.idade != null) {
          pillsHtml += `<span class="rate-live-pill" style="${getIdadeStyle(v.idade, isScale10Idade)}" title="Idade">🔞 ${fmtIntOrDec(v.idade)}</span>`;
        }
        const textHtml = v.text ? `<p class="rate-live-quote">“${esc(v.text)}”</p>` : "";
        return `
          <article class="rate-live-review-item imdb-dvd-review-item">
            <div class="rate-live-review-top">
              <strong class="rate-live-author">${esc(v.author)}</strong>
              <div class="rate-live-pills ${colsClass}">
                ${pillsHtml}
              </div>
            </div>
            ${textHtml}
          </article>
        `;
      })
      .join("");

    return `<div class="imdb-dvd-reviews-list">${itemsHtml}</div>`;
  }

  function openMovieDvdPreview(movieObj) {
    if (!movieObj) return;
    if (typeof openPokedexDvdModal === "function") {
      const targetMovie = normKey(movieObj.movie);
      const targetYear = String(movieObj.year || "");
      const voteCount = st.votesList.filter(
        v => normKey(v.movie) === targetMovie && (!targetYear || String(v.year) === targetYear)
      ).length;
      const hintParts = [];
      if (movieObj.dateLabel && movieObj.year) hintParts.push(`${movieObj.dateLabel} de ${movieObj.year}`);
      if (voteCount > 0) hintParts.push(`${voteCount} ${voteCount === 1 ? "voto" : "votos"}`);

      openPokedexDvdModal(movieObj.movie, "", {
        previewOnly: true,
        customHint: hintParts.join(" • "),
        customReviewsHtml: buildImdbDvdReviewsHtml(movieObj)
      });
    }
  }

  function renderList() {
    const listEl = document.getElementById("imdb-movies-list");
    const countEl = document.getElementById("imdb-movies-count-caption");
    if (!listEl || !countEl) return;

    const mode = getYearMode();
    const ranks = getGlobalRankMap();
    const items = getFilteredMovies();

    items.sort((a, b) => {
      const dir = st.sortDir === "asc" ? 1 : -1;
      if (st.sortBy === "nota") {
        if (Math.abs(a.nota - b.nota) > 1e-6) return (a.nota - b.nota) * dir;
        return a.movie.localeCompare(b.movie, "pt-BR", { sensitivity: "base" });
      }
      if (st.sortBy === "riso") {
        const diff = (a.riso ?? -1) - (b.riso ?? -1);
        if (Math.abs(diff) > 1e-6) return diff * dir;
        return a.movie.localeCompare(b.movie, "pt-BR", { sensitivity: "base" });
      }
      if (st.sortBy === "idade") {
        const aVal = mode === "idade10" ? (a.idade ?? -1) : (a.idade18 ?? -1);
        const bVal = mode === "idade10" ? (b.idade ?? -1) : (b.idade18 ?? -1);
        const diff = aVal - bVal;
        if (Math.abs(diff) > 1e-6) return diff * dir;
        return a.movie.localeCompare(b.movie, "pt-BR", { sensitivity: "base" });
      }
      if (st.sortBy === "lacre") {
        const diff = (a.lacre ?? -1) - (b.lacre ?? -1);
        if (Math.abs(diff) > 1e-6) return diff * dir;
        return a.movie.localeCompare(b.movie, "pt-BR", { sensitivity: "base" });
      }
      return (a.ts - b.ts) * dir;
    });

    countEl.textContent = `${items.length} ${items.length === 1 ? "filme" : "filmes"}`;

    if (!items.length) {
      listEl.innerHTML = `<p class="leaderboard-empty">Nenhum filme encontrado com esse filtro.</p>`;
      return;
    }

    const showYearInDate = st.selectedYear === "all" || st.selectedYear === "all_idade" || st.selectedYear === "all_years";
    const frag = document.createDocumentFragment();
    for (const m of items) {
      const row = document.createElement("div");
      row.className = `movie-row${m.key === st.selectedMovieKey ? " is-selected" : ""}`;
      row.dataset.key = m.key;
      const imgId = `imdb-row-poster-${m.key.replace(/[^a-zA-Z0-9]/g, "_")}`;
      const activeQuad = getActiveMovieQuad(m, mode);
      const qColor = activeQuad ? QUAD_COLORS[activeQuad] : "#8E8E93";
      const rank = ranks.get(m.key);

      let metricsHtml = `<span class="heat-pill" data-metric="nota" style="${getNotaStyle(m.nota)}">${fmtDec(m.nota)}</span>`;
      if (mode === "riso") {
        metricsHtml += `
          <span class="heat-pill" data-metric="riso" style="${m.riso != null ? getRisoStyle(m.riso) : "background:var(--bg-tertiary); color:var(--text-tertiary);"}">${m.riso != null ? fmtDec(m.riso) : "—"}</span>
          <span class="heat-pill" data-metric="lacre" style="${m.lacre != null ? getLacreStyle(m.lacre) : "background:var(--bg-tertiary); color:var(--text-tertiary);"}">${m.lacre != null ? fmtDec(m.lacre) : "—"}</span>
        `;
      } else if (isIdadeMode(mode)) {
        const isScale10 = mode === "idade10";
        const idadeDisplay = isScale10 ? m.idade : m.idade18;
        metricsHtml += `
          <span class="heat-pill" data-metric="idade" style="${idadeDisplay != null ? getIdadeStyle(idadeDisplay, isScale10) : "background:var(--bg-tertiary); color:var(--text-tertiary);"}">${idadeDisplay != null ? fmtDec(idadeDisplay) : "—"}</span>
        `;
      }

      const cachedUrl = getCachedPoster(m.movie) || "assets/icon.jpg";
      row.innerHTML = `
        <img id="${imgId}" class="movie-row-poster" src="${cachedUrl}" alt="${esc(m.movie)}" loading="lazy" referrerpolicy="no-referrer" />
        <div class="movie-row-main">
          <span class="movie-row-title">${esc(m.movie)}</span>
          <span class="movie-row-date">
            ${mode !== "all_nota" ? `<span class="movie-row-qdot" style="background:${qColor};"></span>` : ""}
            <span>${esc(m.dateLabel)}${showYearInDate ? ` ${m.year}` : ""}</span>
            ${buildRankBadgeHtml(rank)}
          </span>
        </div>
        <div class="movie-row-metrics">
          ${metricsHtml}
        </div>
      `;

      row.addEventListener("click", () => {
        st.selectedMovieKey = m.key;
        if (mode === "all_nota") {
          document.querySelectorAll("#imdb-movies-list .movie-row").forEach(el => {
            el.classList.toggle("is-selected", el.dataset.key === m.key);
          });
          openMovieDvdPreview(m);
          return;
        }
        renderAll();
        document.querySelector("#imdb-view .compass-card")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      });

      frag.appendChild(row);

      if (!getCachedPoster(m.movie)) {
        resolveImdbPoster(m.movie).then(url => {
          const img = document.getElementById(imgId);
          if (img && url) img.src = url;
        });
      }
    }
    listEl.replaceChildren(frag);
  }

  function renderAll() {
    renderCompass();
    renderList();
  }

  // ==================== INTERAÇÃO TOUCH / ARRASTE NA BÚSSOLA ====================
  function selectNearestMovieAtPointer(clientX, clientY) {
    const mode = getYearMode();
    if (mode === "all_nota") return;
    const wrap = document.getElementById("imdb-compass-plot-wrap");
    if (!wrap) return;
    const rect = wrap.getBoundingClientRect();
    const px = ((clientX - rect.left) / rect.width) * 320;
    const py = ((clientY - rect.top) / rect.height) * 320;
    const bounds = getViewportBounds();

    const pool = getFilteredMovies().filter(m => getMovieXVal(m, mode) != null && getMovieYVal(m, mode) != null);
    let best = null;
    let bestDist = 42;

    for (const m of pool) {
      const pt = mapCoords(getMovieXVal(m, mode), getMovieYVal(m, mode), bounds);
      const d = Math.hypot(pt.x - px, pt.y - py);
      if (d < bestDist) {
        bestDist = d;
        best = m;
      }
    }

    if (best && best.key !== st.selectedMovieKey) {
      st.selectedMovieKey = best.key;
      renderCompass();
      document.querySelectorAll("#imdb-movies-list .movie-row").forEach(el => {
        el.classList.toggle("is-selected", el.dataset.key === best.key);
      });
    }
  }

  function bindEvents() {
    const wrap = document.getElementById("imdb-compass-plot-wrap");
    let dragging = false;

    if (wrap) {
      wrap.addEventListener("pointerdown", e => {
        dragging = true;
        wrap.setPointerCapture?.(e.pointerId);
        selectNearestMovieAtPointer(e.clientX, e.clientY);
      });
      wrap.addEventListener("pointermove", e => {
        if (!dragging) return;
        selectNearestMovieAtPointer(e.clientX, e.clientY);
      });
      wrap.addEventListener("pointerup", () => { dragging = false; });
      wrap.addEventListener("pointercancel", () => { dragging = false; });
    }

    document.getElementById("imdb-compass-inspector")?.addEventListener("click", () => {
      if (!st.selectedMovieKey) return;
      const movieObj = st.allMovies.find(m => m.key === st.selectedMovieKey);
      if (movieObj) openMovieDvdPreview(movieObj);
    });

    const yearModal = document.getElementById("modal-imdb-year");
    document.getElementById("btn-imdb-year-picker")?.addEventListener("click", () => {
      renderYearPickerModal();
      yearModal?.classList.remove("hidden");
    });
    document.getElementById("btn-close-year-modal")?.addEventListener("click", () => {
      yearModal?.classList.add("hidden");
    });
    yearModal?.addEventListener("click", e => {
      if (e.target === yearModal) yearModal.classList.add("hidden");
    });

    // Modal de edição dos eixos X e Y (2025+, válido apenas durante a sessão na aba)
    const axesModal = document.getElementById("modal-imdb-axes");
    document.getElementById("btn-imdb-axes-picker")?.addEventListener("click", () => {
      updateAxesModalUI();
      axesModal?.classList.remove("hidden");
    });
    document.getElementById("btn-close-axes-modal")?.addEventListener("click", () => {
      axesModal?.classList.add("hidden");
    });
    axesModal?.addEventListener("click", e => {
      if (e.target === axesModal) axesModal.classList.add("hidden");
    });

    // Botão 3D/2D direto na barra de controles
    document.getElementById("btn-imdb-toggle-3d")?.addEventListener("click", () => {
      if (st.chartMode === "3d") {
        st.chartMode = "2d";
        updateAxesModalUI();
        renderAll();
      } else {
        st.chartMode = "3d";
        st.selectedQuad = "all";
        setQuadPaletteOpen(false);
        document.querySelectorAll("#imdb-view .quad-chip").forEach(b => {
          b.classList.toggle("active", b.dataset.quad === "all");
        });
        cam3d.yaw = -0.62;
        cam3d.pitch = 0.38;
        cam3d.zoom = 1;
        cam3d.targetZoom = 1;
        cam3d.panX = 0;
        cam3d.panY = 0;
        cam3d.targetPanX = 0;
        cam3d.targetPanY = 0;
        cam3d.velYaw = 0.028; // leve giro inicial para mostrar o efeito 3D imediatamente
        cam3d.velPitch = 0;
        updateAxesModalUI();
        renderAll();
        start3dAnimationIfNeeded();
      }
    });

    // Botão setinha para abrir/fechar as cores dos quadrantes
    document.getElementById("btn-imdb-quad-expand")?.addEventListener("click", () => {
      setQuadPaletteOpen(!st.quadPaletteOpen);
    });
    document.querySelectorAll("#modal-imdb-axes .rate-name-chip").forEach(btn => {
      btn.addEventListener("click", () => {
        const axis = btn.dataset.axis;
        const metric = btn.dataset.metric;
        if (axis === "x") {
          if (metric === st.axisY) st.axisY = st.axisX;
          st.axisX = metric;
        } else if (axis === "y") {
          if (metric === st.axisX) st.axisX = st.axisY;
          st.axisY = metric;
        }
        st.chartMode = "2d";
        updateAxesModalUI();
        renderAll();
      });
    });
    document.getElementById("btn-imdb-axes-reset")?.addEventListener("click", () => {
      st.chartMode = "2d";
      st.axisX = "nota";
      st.axisY = "riso";
      updateAxesModalUI();
      renderAll();
      axesModal?.classList.add("hidden");
    });

    // Interação de órbita 3D + Zoom focado no ponteiro (scroll no PC e pinch-to-zoom com 2 dedos no celular)
    const wrap3d = document.getElementById("imdb-compass-3d-wrap");
    if (wrap3d) {
      const clampZoom = z => Math.max(0.68, Math.min(2.6, z));
      const clampPanVal = (val, rect, z) => {
        if (z <= 1.01) return 0;
        const maxPan = Math.min(rect.width, rect.height) * 0.48 * (z - 1);
        return Math.max(-maxPan, Math.min(maxPan, val));
      };
      const getPinchMetrics = rect => {
        const pts = Array.from(cam3d.activePointers.values());
        if (pts.length < 2) return { dist: 0, midX: rect.width * 0.5, midY: rect.height * 0.52 };
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const midX = (pts[0].x + pts[1].x) * 0.5 - rect.left;
        const midY = (pts[0].y + pts[1].y) * 0.5 - rect.top;
        return { dist, midX, midY };
      };

      wrap3d.addEventListener("wheel", e => {
        if (st.chartMode !== "3d") return;
        e.preventDefault();
        const rect = wrap3d.getBoundingClientRect();
        const baseCx = rect.width * 0.5;
        const baseCy = rect.height * 0.52;
        const px = e.clientX - rect.left;
        const py = e.clientY - rect.top;

        const oldZ = cam3d.targetZoom;
        const factor = Math.exp(-e.deltaY * 0.0014);
        const newZ = clampZoom(oldZ * factor);
        const k = newZ / oldZ;

        if (newZ <= 1.01) {
          cam3d.targetPanX = 0;
          cam3d.targetPanY = 0;
        } else {
          const rawPanX = (px - baseCx) - (px - (baseCx + cam3d.targetPanX)) * k;
          const rawPanY = (py - baseCy) - (py - (baseCy + cam3d.targetPanY)) * k;
          cam3d.targetPanX = clampPanVal(rawPanX, rect, newZ);
          cam3d.targetPanY = clampPanVal(rawPanY, rect, newZ);
        }
        cam3d.targetZoom = newZ;
        start3dAnimationIfNeeded();
      }, { passive: false });

      wrap3d.addEventListener("pointerdown", e => {
        if (e.target && e.target.closest && e.target.closest("#btn-imdb-3d-reset-cam")) return;
        cam3d.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        wrap3d.setPointerCapture?.(e.pointerId);

        if (cam3d.activePointers.size >= 2) {
          const rect = wrap3d.getBoundingClientRect();
          const pm = getPinchMetrics(rect);
          cam3d.pinching = true;
          cam3d.dragging = false;
          cam3d.moved = true;
          cam3d.velYaw = 0;
          cam3d.velPitch = 0;
          cam3d.pinchStartDist = Math.max(10, pm.dist);
          cam3d.pinchStartZoom = cam3d.targetZoom;
          cam3d.pinchStartMidX = pm.midX;
          cam3d.pinchStartMidY = pm.midY;
          cam3d.pinchStartPanX = cam3d.targetPanX;
          cam3d.pinchStartPanY = cam3d.targetPanY;
        } else {
          cam3d.pinching = false;
          cam3d.dragging = true;
          cam3d.moved = false;
          cam3d.startX = e.clientX;
          cam3d.startY = e.clientY;
          cam3d.lastX = e.clientX;
          cam3d.lastY = e.clientY;
          cam3d.velYaw = 0;
          cam3d.velPitch = 0;
        }
        start3dAnimationIfNeeded();
      });

      wrap3d.addEventListener("pointermove", e => {
        if (!cam3d.activePointers.has(e.pointerId)) return;
        cam3d.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

        if (cam3d.pinching && cam3d.activePointers.size >= 2) {
          const rect = wrap3d.getBoundingClientRect();
          const pm = getPinchMetrics(rect);
          if (pm.dist > 0 && cam3d.pinchStartDist > 0) {
            const baseCx = rect.width * 0.5;
            const baseCy = rect.height * 0.52;
            const nextZoom = clampZoom(cam3d.pinchStartZoom * (pm.dist / cam3d.pinchStartDist));
            const k = nextZoom / cam3d.pinchStartZoom;
            const rawPanX = (pm.midX - baseCx) - (cam3d.pinchStartMidX - (baseCx + cam3d.pinchStartPanX)) * k;
            const rawPanY = (pm.midY - baseCy) - (cam3d.pinchStartMidY - (baseCy + cam3d.pinchStartPanY)) * k;
            const nextPanX = clampPanVal(rawPanX, rect, nextZoom);
            const nextPanY = clampPanVal(rawPanY, rect, nextZoom);

            cam3d.targetZoom = nextZoom;
            cam3d.zoom = nextZoom;
            cam3d.targetPanX = nextPanX;
            cam3d.panX = nextPanX;
            cam3d.targetPanY = nextPanY;
            cam3d.panY = nextPanY;
          }
          return;
        }

        if (!cam3d.dragging) return;
        const dx = e.clientX - cam3d.lastX;
        const dy = e.clientY - cam3d.lastY;
        if (Math.hypot(e.clientX - cam3d.startX, e.clientY - cam3d.startY) > 6) {
          cam3d.moved = true;
        }
        cam3d.lastX = e.clientX;
        cam3d.lastY = e.clientY;
        cam3d.velYaw = -dx * 0.0085;
        cam3d.velPitch = dy * 0.0085;
        cam3d.yaw += cam3d.velYaw;
        cam3d.pitch = Math.max(-1.25, Math.min(1.25, cam3d.pitch + cam3d.velPitch));
      });

      const end3dDrag = e => {
        if (e && cam3d.activePointers.has(e.pointerId)) {
          cam3d.activePointers.delete(e.pointerId);
        }
        if (cam3d.pinching) {
          if (cam3d.activePointers.size < 2) {
            cam3d.pinching = false;
            if (cam3d.activePointers.size === 1) {
              const rem = Array.from(cam3d.activePointers.values())[0];
              cam3d.dragging = true;
              cam3d.moved = true;
              cam3d.lastX = rem.x;
              cam3d.lastY = rem.y;
            }
          }
          start3dAnimationIfNeeded();
          return;
        }
        if (!cam3d.dragging) return;
        const wasClick = !cam3d.moved;
        cam3d.dragging = false;
        if (wasClick && e && e.type === "pointerup") {
          selectNearest3dMovieAtPointer(e.clientX, e.clientY);
        }
        start3dAnimationIfNeeded();
      };
      wrap3d.addEventListener("pointerup", end3dDrag);
      wrap3d.addEventListener("pointercancel", end3dDrag);
    }

    document.getElementById("btn-imdb-3d-reset-cam")?.addEventListener("click", e => {
      e.stopPropagation();
      cam3d.yaw = -0.62;
      cam3d.pitch = 0.38;
      cam3d.targetZoom = 1;
      cam3d.targetPanX = 0;
      cam3d.targetPanY = 0;
      cam3d.velYaw = 0;
      cam3d.velPitch = 0;
      start3dAnimationIfNeeded();
    });

    window.addEventListener("resize", () => {
      if (st.chartMode === "3d") {
        const wrap = document.getElementById("imdb-compass-3d-wrap");
        if (wrap) {
          wrap.style.height = "";
          wrap.style.aspectRatio = "";
        }
        st.last2dStageHeight = 0;
        drawCompass3dFrame();
      }
    });

    document.querySelectorAll("#imdb-view .quad-chip").forEach(btn => {
      btn.addEventListener("click", () => {
        const clicked = btn.dataset.quad;
        if (clicked === "all" && st.selectedQuad === "all") {
          setQuadPaletteOpen(!st.quadPaletteOpen);
          return;
        }
        const nextQuad = (clicked !== "all" && st.selectedQuad === clicked) ? "all" : clicked;
        st.selectedQuad = nextQuad;
        document.querySelectorAll("#imdb-view .quad-chip").forEach(b => {
          b.classList.toggle("active", b.dataset.quad === nextQuad);
        });
        syncQuadBarColorState();
        renderAll();
      });
    });

    document.getElementById("imdb-search-input")?.addEventListener("input", e => {
      st.search = e.target.value || "";
      renderAll();
    });

    document.getElementById("pokedex-modal-reviews")?.addEventListener("click", e => {
      if (e.target && e.target.closest && e.target.closest(".imdb-reviews-play-btn")) {
        document.getElementById("modal-pokedex-dvd")?.classList.add("hidden");
        if (typeof switchMainTab === "function") {
          switchMainTab("game");
        }
      }
    });
  }

  // ==================== REVIEWS AO VIVO NA PÁGINA DE AVALIAÇÃO ====================
  function getCurrentRateVoterName() {
    try {
      if (typeof state !== "undefined" && state.rateSelectedVoter && state.rateSelectedVoter !== "Outre") {
        return state.rateSelectedVoter;
      }
      if (typeof getSavedRateVoter === "function") {
        return getSavedRateVoter() || "";
      }
    } catch (_) {}
    return "";
  }

  function getVotesForMovie(movieTitle) {
    const target = normKey(normMovie(movieTitle));
    if (!target) return [];

    // Pega votos oficiais da planilha para este filme (filtrando para a temporada mais recente se repetido)
    const sheetMatches = st.votesList.filter(v => normKey(v.movie) === target);
    const maxYear = sheetMatches.reduce((acc, v) => Math.max(acc, Number(v.year) || 0), 0);
    const currentYearVotes = maxYear
      ? sheetMatches.filter(v => Number(v.year) === maxYear)
      : [];

    // Combina com voto otimista (caso a pessoa acabou de enviar e o Forms ainda está gravando)
    const optimisticMatches = st.optimisticVotes.filter(ov => {
      if (normKey(ov.movie) !== target) return false;
      return !currentYearVotes.some(v => normKey(v.author) === normKey(ov.author));
    });

    const combined = [...currentYearVotes, ...optimisticMatches];
    // Mais recente primeiro para que novos votos apareçam logo no topo em tempo real
    combined.sort((a, b) => (b.fullTs - a.fullTs) || ((b.rowIdx || 0) - (a.rowIdx || 0)));
    return combined;
  }

  function fmtIntOrDec(v) {
    if (v == null || Number.isNaN(Number(v))) return "—";
    const num = Number(v);
    return Number.isInteger(num) ? String(num) : num.toFixed(1).replace(".", ",");
  }

  function renderRateLiveReviewsDOM(movieTitle) {
    const cardEl = document.getElementById("rate-live-reviews-card");
    const listEl = document.getElementById("rate-live-reviews-list");
    const countEl = document.getElementById("rate-live-count");
    if (!cardEl || !listEl) return;

    if (typeof isCurrentRateMovieExpired === "function" && isCurrentRateMovieExpired()) {
      cardEl.classList.add("hidden");
      if (typeof state !== "undefined" && state.activeTab === "rate") {
        stopLivePolling();
      }
      return;
    }

    const prevMovie = st.liveRateMovie;
    st.liveRateMovie = movieTitle || "";
    if (normKey(prevMovie) !== normKey(st.liveRateMovie)) {
      st.lastRenderedReviewsSig = "";
      st.renderedReviewKeys = new Set();
    }

    const votes = getVotesForMovie(movieTitle);
    const myVoterKey = normKey(getCurrentRateVoterName());

    // Assinatura determinística: se os dados visíveis não mudaram, não toca no DOM (zero flicker!)
    const sig = `${normKey(movieTitle)}|${myVoterKey}|` + votes
      .map(v => `${normKey(v.author)}:${v.nota}:${v.riso ?? ""}:${v.lacre ?? ""}:${v.text}`)
      .join("||");
    if (sig === st.lastRenderedReviewsSig && listEl.children.length > 0) {
      return;
    }

    const hadRenderedBefore = st.renderedReviewKeys.size > 0;
    const prevKeys = st.renderedReviewKeys;
    const nextKeys = new Set();
    st.lastRenderedReviewsSig = sig;

    if (countEl) {
      countEl.textContent = `${votes.length} ${votes.length === 1 ? "voto" : "votos"}`;
    }

    if (!votes.length) {
      st.renderedReviewKeys = nextKeys;
      listEl.innerHTML = `<p class="leaderboard-empty">Aguardando as avaliações da galera chegarem...</p>`;
      return;
    }

    listEl.innerHTML = votes
      .map(v => {
        const itemKey = `${normKey(v.author)}|${v.nota}|${v.riso ?? ""}|${v.lacre ?? ""}|${v.text}`;
        nextKeys.add(itemKey);
        const isNew = hadRenderedBefore && !prevKeys.has(itemKey);
        const isMe = myVoterKey && normKey(v.author) === myVoterKey;
        const textHtml = v.text
          ? `<p class="rate-live-quote">“${esc(v.text)}”</p>`
          : "";
        return `
          <article class="rate-live-review-item${isMe ? " is-me" : ""}${isNew ? " is-new" : ""}">
            <div class="rate-live-review-top">
              <div class="rate-live-author-wrap">
                <strong class="rate-live-author">${esc(v.author)}</strong>
                ${isMe ? `<span class="rate-live-you-pill">Você</span>` : ""}
              </div>
              <div class="rate-live-pills">
                <span class="rate-live-pill" style="${getNotaStyle(v.nota)}" title="Nota">⭐ ${fmtIntOrDec(v.nota)}</span>
                ${v.riso != null ? `<span class="rate-live-pill" style="${getRisoStyle(v.riso)}" title="Risômetro">😂 ${fmtIntOrDec(v.riso)}</span>` : ""}
                ${v.lacre != null ? `<span class="rate-live-pill" style="${getLacreStyle(v.lacre)}" title="Lacrômetro">🏳️‍🌈 ${fmtIntOrDec(v.lacre)}</span>` : ""}
              </div>
            </div>
            ${textHtml}
          </article>
        `;
      })
      .join("");

    st.renderedReviewKeys = nextKeys;
  }

  async function renderRateLiveReviews(movieTitle, forceFetch = false) {
    initImdbModule();
    st.liveRateMovie = movieTitle || "";
    if (st.loaded) {
      renderRateLiveReviewsDOM(movieTitle);
    }
    const res = await loadSheet(forceFetch || !st.loaded);
    if (res.changed || !st.loaded || forceFetch) {
      renderRateLiveReviewsDOM(movieTitle);
    }
  }

  function notifyJustVoted(movieTitle, voteData) {
    initImdbModule();
    const cleanMovie = normMovie(movieTitle);
    if (voteData && cleanMovie) {
      st.optimisticVotes = st.optimisticVotes.filter(
        ov => !(normKey(ov.movie) === normKey(cleanMovie) && normKey(ov.author) === normKey(voteData.author))
      );
      st.optimisticVotes.push({
        id: `opt|${Date.now()}`,
        rowIdx: 999999,
        movie: cleanMovie,
        year: String(new Date().getFullYear()),
        ts: Date.now(),
        fullTs: Date.now(),
        author: voteData.author || "Você",
        nota: Number(voteData.nota) || 0,
        riso: voteData.riso != null ? Number(voteData.riso) : null,
        lacre: voteData.lacre != null ? Number(voteData.lacre) : null,
        text: String(voteData.text || "").trim(),
        createdAt: Date.now()
      });
    }
    renderRateLiveReviewsDOM(cleanMovie);
    startLivePolling();

    // Rebusca rapidamente após o Google Forms gravar a nova linha na planilha
    [1800, 4500].forEach(delay => {
      setTimeout(() => liveTick(true), delay);
    });
  }

  // ==================== ATUALIZAÇÃO EM TEMPO REAL (COMPASSO + AVALIAÇÃO) ====================
  function shouldLivePollNow() {
    if (document.visibilityState !== "visible") return false;
    try {
      if (typeof state === "undefined") return false;
      if (state.activeTab === "imdb") return true;
      if (
        state.activeTab === "rate" &&
        typeof isCurrentRateMovieVoted === "function" &&
        isCurrentRateMovieVoted() &&
        !(typeof isCurrentRateMovieExpired === "function" && isCurrentRateMovieExpired())
      ) {
        return true;
      }
    } catch (_) {}
    return false;
  }

  async function liveTick(forceRender = false) {
    if (
      typeof state !== "undefined" &&
      state.activeTab === "rate" &&
      typeof isCurrentRateMovieExpired === "function" &&
      isCurrentRateMovieExpired()
    ) {
      document.getElementById("rate-live-reviews-card")?.classList.add("hidden");
      stopLivePolling();
      return;
    }
    if (!shouldLivePollNow()) return;
    try {
      const res = await loadSheet(true);
      if (!res.changed && !forceRender) return;

      if (typeof state !== "undefined" && state.activeTab === "imdb") {
        renderYearPickerModal();
        renderSortAndTableHeader();
        renderAll();
      }
      if (typeof state !== "undefined" && state.activeTab === "rate") {
        const movieName = state.rateMovieTitle || st.liveRateMovie;
        if (movieName) renderRateLiveReviewsDOM(movieName);
      }
    } catch (_) {}
  }

  function startLivePolling() {
    initImdbModule();
    if (st.livePollTimer) return;
    st.livePollTimer = setInterval(() => {
      liveTick(false);
    }, LIVE_POLL_INTERVAL_MS);
  }

  function stopLivePolling() {
    if (st.livePollTimer) {
      clearInterval(st.livePollTimer);
      st.livePollTimer = null;
    }
  }

  function initImdbModule() {
    if (st.initialized) return;
    st.initialized = true;
    initPosterCache();
    bindEvents();

    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible" && shouldLivePollNow()) {
        liveTick(false);
      }
    });

    // Redesenha o cubo 3D imediatamente ao trocar entre tema claro e escuro
    if (typeof MutationObserver !== "undefined") {
      new MutationObserver(() => {
        if (st.chartMode === "3d") drawCompass3dFrame();
      }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    }
  }

  function findBestYearDefault() {
    const years = Array.from(new Set(st.allMovies.map(m => m.year)))
      .filter(Boolean)
      .sort((a, b) => Number(b) - Number(a));
    return years[0] || "2026";
  }

  function resetAxesToDefault() {
    stop3dLoop();
    st.chartMode = "2d";
    st.axisX = "nota";
    st.axisY = "riso";
    setQuadPaletteOpen(false);
    updateAxesModalUI();
  }

  async function onEnterView(forceRefresh = true) {
    initImdbModule();
    // Ao sair e voltar para a aba IMDb, restaura sempre os eixos padrão (Nota × Risômetro)
    const needsAxisReset = st.chartMode !== "2d" || st.axisX !== "nota" || st.axisY !== "riso";
    resetAxesToDefault();
    const hadData = st.loaded;
    if (hadData && needsAxisReset) {
      renderAll();
    }
    const res = await loadSheet(forceRefresh);
    if (!hadData) {
      selectYear(findBestYearDefault());
    } else if (res && res.changed) {
      renderYearPickerModal();
      renderSortAndTableHeader();
      renderAll();
    }
    startLivePolling();
  }

  function findMovieMatch(movieTitle) {
    const target = normKey(normMovie(movieTitle));
    if (!target) return null;
    const matches = st.allMovies
      .filter(m => normKey(m.movie) === target)
      .sort((a, b) => b.ts - a.ts);
    if (matches.length) return matches[0];
    const partial = st.allMovies
      .filter(m => normKey(m.movie).includes(target) || target.includes(normKey(m.movie)))
      .sort((a, b) => b.ts - a.ts);
    return partial[0] || null;
  }

  async function openWithMovie(movieTitle) {
    initImdbModule();
    resetAxesToDefault();
    st.search = "";
    const searchEl = document.getElementById("imdb-search-input");
    if (searchEl) searchEl.value = "";

    await loadSheet(true);
    let found = findMovieMatch(movieTitle);

    if (found) {
      selectYear(found.year, found.key);
    } else {
      selectYear(findBestYearDefault());
      setTimeout(async () => {
        await loadSheet(true);
        const retryFound = findMovieMatch(movieTitle);
        if (retryFound) {
          selectYear(retryFound.year, retryFound.key);
        }
      }, 2500);
    }
    startLivePolling();
  }

  window.OvavatImdb = {
    init: initImdbModule,
    onEnterView,
    openWithMovie,
    renderRateLiveReviews,
    notifyJustVoted,
    startLivePolling,
    stopLivePolling,
    buildReviewMediaHtml,
    refresh: () => onEnterView(true)
  };
})();
