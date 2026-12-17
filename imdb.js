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
    sortBy: "date",
    sortDir: "desc",
    mobileMetric: "nota",
    search: "",
    selectedMovieKey: null,
    posterCache: {}
  };

  const LIVE_POLL_INTERVAL_MS = 5000;

  function esc(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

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

  function getMovieYVal(m, mode = getYearMode()) {
    if (mode === "riso") return m.riso;
    if (mode === "idade") return m.idade18;
    if (mode === "idade10") return m.idade;
    return null;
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
      const author = c[3] && c[3].v != null ? String(c[3].v).trim() : "Anônimo";
      const col4 = c[4] && c[4].v != null ? Number(String(c[4].v).replace(",", ".")) : null;
      const col5 = c[5] && c[5].v != null ? Number(String(c[5].v).replace(",", ".")) : null;
      const col6Text = c[6] && c[6].v != null ? String(c[6].v).trim() : "";
      const col5Text = c[5] && c[5].v != null ? String(c[5].v).trim() : "";

      if (nota == null || Number.isNaN(nota) || nota < 0 || nota > 10) continue;

      const risoVal = yearNum >= 2025 && col4 != null && !Number.isNaN(col4) && col4 >= 0 && col4 <= 10 ? col4 : null;
      const lacreVal = yearNum >= 2025 && col5 != null && !Number.isNaN(col5) && col5 >= 0 && col5 <= 10 ? col5 : null;
      const reviewText = yearNum === 2024 ? col5Text : col6Text;

      votesList.push({
        id: `${dt.fullTs}|${idx}|${normKey(author)}`,
        rowIdx: idx,
        movie,
        year: dt.year,
        ts: dt.ts,
        fullTs: dt.fullTs || dt.ts,
        timeLabel: dt.timeLabel,
        author: author || "Anônimo",
        nota,
        riso: risoVal,
        lacre: lacreVal,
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
  function getYearPillLabel(year) {
    if (year === "all") return "Todos (2025+)";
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

    if (topWrap) {
      topWrap.innerHTML = `<button type="button" class="rate-name-chip imdb-year-top-btn${st.selectedYear === "all_years" ? " active" : ""}" data-year="all_years"><span>Todos (Geral)</span><span class="imdb-year-chip-sub">Somente lista • sem gráfico</span></button>`;
    }

    if (modernGrid) {
      const modernHtml = modernYears
        .map(y => `<button type="button" class="rate-name-chip${st.selectedYear === y ? " active" : ""}" data-year="${y}">${y}</button>`)
        .join("");
      const allHtml = `<button type="button" class="rate-name-chip imdb-year-all-chip${st.selectedYear === "all" ? " active" : ""}" data-year="all">Todos (a partir de 2025)</button>`;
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

    document.querySelectorAll("#imdb-view .quad-chip").forEach(b => {
      b.classList.toggle("active", b.dataset.quad === "all");
    });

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
    return st.allMovies.filter(m => {
      if (!matchesSelectedYear(m)) return false;
      if (mode !== "all_nota" && st.selectedQuad !== "all" && m.quad !== st.selectedQuad) return false;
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

  function renderCompass() {
    const mode = getYearMode();
    const quadRow = document.getElementById("imdb-quad-filter-row");
    const stageShell = document.getElementById("imdb-compass-stage-shell");
    const inspector = document.getElementById("imdb-compass-inspector");
    const legacyNote = document.getElementById("imdb-compass-legacy-note");
    const axisTop = document.getElementById("imdb-axis-top-label");
    const axisBottom = document.getElementById("imdb-axis-bottom-label");
    const titleEl = document.getElementById("imdb-compass-title");

    if (titleEl) {
      titleEl.textContent = mode === "all_nota" ? "Todos os Filmes" : "Bússola de Filmes";
    }

    if (mode === "all_nota") {
      quadRow?.classList.add("hidden");
      stageShell?.classList.add("hidden");
      inspector?.classList.add("hidden");
      if (legacyNote) {
        const maxYear = Math.max(2026, ...st.allMovies.map(m => Number(m.year) || 0));
        legacyNote.classList.remove("hidden");
        legacyNote.innerHTML = `Exibindo todos os anos juntos (2022–${maxYear}) apenas por Nota.<br>O gráfico fica oculto porque 2022–2024 usava Idade e a partir de 2025 começou a ser usado Risômetro.`;
      }
      return;
    }

    quadRow?.classList.remove("hidden");
    stageShell?.classList.remove("hidden");
    inspector?.classList.remove("hidden");
    legacyNote?.classList.add("hidden");

    const idadeFlag = isIdadeMode(mode);
    if (axisTop) axisTop.textContent = idadeFlag ? "DE ADULTO 🔞" : "EU RI 😂";
    if (axisBottom) axisBottom.textContent = idadeFlag ? "INFANTIL 👶" : "NEM RI 😐";

    const svg = document.getElementById("imdb-compass-svg");
    if (!svg) return;
    const bounds = getViewportBounds();
    const W = 320, H = 320;
    const yMid = mode === "idade" ? 13 : 5;
    const mid = mapCoords(5, yMid, bounds);

    const yearMovies = st.allMovies.filter(
      m => matchesSelectedYear(m) && getMovieYVal(m, mode) != null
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
      const sp = mapCoords(selectedObj.nota, getMovieYVal(selectedObj, mode), bounds);
      markup += `
        <line class="compass-crosshair" x1="${sp.x}" y1="0" x2="${sp.x}" y2="${H}"></line>
        <line class="compass-crosshair" x1="0" y1="${sp.y}" x2="${W}" y2="${sp.y}"></line>
      `;
    }

    const ordered = [...yearMovies].sort((a, b) => (a.key === st.selectedMovieKey ? 1 : b.key === st.selectedMovieKey ? -1 : 0));
    for (const m of ordered) {
      const pt = mapCoords(m.nota, getMovieYVal(m, mode), bounds);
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
    const qColor = m.quad ? QUAD_COLORS[m.quad] : "#8E8E93";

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

  function openMovieDvdPreview(movieObj) {
    if (!movieObj) return;
    if (typeof openPokedexDvdModal === "function") {
      openPokedexDvdModal(movieObj.movie, "", { previewOnly: true });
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
      const qColor = m.quad ? QUAD_COLORS[m.quad] : "#8E8E93";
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

    const pool = getFilteredMovies().filter(m => getMovieYVal(m, mode) != null);
    let best = null;
    let bestDist = 42;

    for (const m of pool) {
      const pt = mapCoords(m.nota, getMovieYVal(m, mode), bounds);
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

    document.querySelectorAll("#imdb-view .quad-chip").forEach(btn => {
      btn.addEventListener("click", () => {
        const clicked = btn.dataset.quad;
        const nextQuad = (clicked !== "all" && st.selectedQuad === clicked) ? "all" : clicked;
        st.selectedQuad = nextQuad;
        document.querySelectorAll("#imdb-view .quad-chip").forEach(b => {
          b.classList.toggle("active", b.dataset.quad === nextQuad);
        });
        renderAll();
      });
    });

    document.getElementById("imdb-search-input")?.addEventListener("input", e => {
      st.search = e.target.value || "";
      renderAll();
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
    const avgRowEl = document.getElementById("rate-live-averages");
    if (!cardEl || !listEl) return;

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

    if (avgRowEl) {
      if (votes.length) {
        const avgNota = votes.reduce((s, v) => s + v.nota, 0) / votes.length;
        const risoVotes = votes.filter(v => v.riso != null);
        const lacreVotes = votes.filter(v => v.lacre != null);
        const avgRiso = risoVotes.length ? risoVotes.reduce((s, v) => s + v.riso, 0) / risoVotes.length : null;
        const avgLacre = lacreVotes.length ? lacreVotes.reduce((s, v) => s + v.lacre, 0) / lacreVotes.length : null;

        avgRowEl.classList.remove("hidden");
        avgRowEl.innerHTML = `
          <div class="rate-live-avg-chip" style="${getNotaStyle(avgNota)}">
            <span class="rate-live-avg-val">${fmtDec(avgNota)}<span class="rate-live-avg-icon">⭐</span></span>
          </div>
          ${avgRiso != null ? `
            <div class="rate-live-avg-chip" style="${getRisoStyle(avgRiso)}">
              <span class="rate-live-avg-val">${fmtDec(avgRiso)}<span class="rate-live-avg-icon">😂</span></span>
            </div>
          ` : ""}
          ${avgLacre != null ? `
            <div class="rate-live-avg-chip" style="${getLacreStyle(avgLacre)}">
              <span class="rate-live-avg-val">${fmtDec(avgLacre)}<span class="rate-live-avg-icon">🏳️‍🌈</span></span>
            </div>
          ` : ""}
        `;
      } else {
        avgRowEl.classList.add("hidden");
        avgRowEl.innerHTML = "";
      }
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
      if (state.activeTab === "rate" && typeof isCurrentRateMovieVoted === "function" && isCurrentRateMovieVoted()) {
        return true;
      }
    } catch (_) {}
    return false;
  }

  async function liveTick(forceRender = false) {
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
  }

  function findBestYearDefault() {
    const years = Array.from(new Set(st.allMovies.map(m => m.year)))
      .filter(Boolean)
      .sort((a, b) => Number(b) - Number(a));
    return years[0] || "2026";
  }

  async function onEnterView(forceRefresh = true) {
    initImdbModule();
    const hadData = st.loaded;
    await loadSheet(forceRefresh);
    if (!hadData) {
      selectYear(findBestYearDefault());
    } else {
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
    refresh: () => onEnterView(true)
  };
})();
