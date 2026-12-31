// ============================================================================
// OVAVAT • BACKLOG DE FILMES (Sugestões, Fila Admin, Letterboxd & Push)
// ============================================================================

(function () {
  const ADMIN_USERNAME = "fruet";
  const LETTERBOXD_LIST_URL =
    "https://letterboxd.com/gabrielfruet/list/backlog-filmes-nacionais-cineminha/";
  const TMDB_READ_TOKEN =
    "eyJhbGciOiJIUzI1NiJ9.eyJhdWQiOiJiM2Y4ZmI1MGUyNmQzNDY0NTlmNWFmZjEzNzc5MmUyMCIsIm5iZiI6MTc5ODc2MDA3Mi4xOTIsInN1YiI6IjZiMzZlNjg4OTA0Y2JmMGNkYzc5NDZjOCIsInNjb3BlcyI6WyJhcGlfcmVhZCJdLCJ2ZXJzaW9uIjoxfQ.H3pz651VVFSktqb6PUVYB19gw3Q9KEPDTURHTybRuZM";
  const TMDB_API_BASE = "https://api.themoviedb.org/3";
  const TMDB_IMG_BASE = "https://image.tmdb.org/t/p/w342";

  // Base oficial importada do CSV da lista do Letterboxd (160 filmes)
  // Os 5 últimos já trazem título em português, pôster, autor e sinopse.
  const BASELINE_BACKLOG_MOVIES = [
    { title: "Porta dos Fundos: Contrato Vitalício", year: "2016", url: "https://boxd.it/dNtG" },
    { title: "Neurotic Quest for Serenity", year: "2017", url: "https://boxd.it/cjuW" },
    { title: "Stranded", year: "2021", url: "https://boxd.it/vKR2" },
    { title: "O Amor Dá Trabalho", year: "2019", url: "https://boxd.it/mKvi" },
    { title: "Head Over Heels 2", year: "2012", url: "https://boxd.it/53dw" },
    { title: "Head Over Heels 3", year: "2019", url: "https://boxd.it/kATU" },
    { title: "Just Short of Perfect", year: "2021", url: "https://boxd.it/xwoO" },
    { title: "Vai que Cola 2: O Começo", year: "2019", url: "https://boxd.it/mKKW" },
    { title: "Cine Holliúdy 2: A Chibata Sideral", year: "2018", url: "https://boxd.it/kkpO" },
    { title: "Sai de Baixo: O Filme", year: "2019", url: "https://boxd.it/l49s" },
    { title: "A Boyfriend for My Wife", year: "2016", url: "https://boxd.it/c2x0" },
    { title: "O Marido Virgem", year: "1974", url: "https://boxd.it/hifG" },
    { title: "L.O.C.A. – Liga das Obsessivas Compulsivas por Amor", year: "2021", url: "https://boxd.it/pjB0" },
    { title: "Um Show de Verão", year: "2004", url: "https://boxd.it/73WA" },
    { title: "Express Kidnapping", year: "2018", url: "https://boxd.it/khFk" },
    { title: "Gosto se Discute", year: "2017", url: "https://boxd.it/hkeg" },
    { title: "The Heartthrob", year: "2019", url: "https://boxd.it/l8Lq" },
    { title: "Someone Borrowed", year: "2022", url: "https://boxd.it/CEN8" },
    { title: "Meu Passado Me Condena: O Filme", year: "2013", url: "https://boxd.it/6JCg" },
    { title: "Meu Passado Me Condena 2: O Filme", year: "2015", url: "https://boxd.it/bEd6" },
    { title: "Meus Dois Amores", year: "2015", url: "https://boxd.it/6JwM" },
    { title: "Tudo Acaba Em Festa", year: "2018", url: "https://boxd.it/k3Rc" },
    { title: "Once Upon a Time Veronica", year: "2012", url: "https://boxd.it/4bSg" },
    { title: "Raquel 1:1", year: "2022", url: "https://boxd.it/tHHk" },
    { title: "Nobody Belongs to Nobody", year: "2023", url: "https://boxd.it/ymUM" },
    { title: "Good Luck", year: "2014", url: "https://boxd.it/7hJK" },
    { title: "Irma Vap: O Retorno", year: "2006", url: "https://boxd.it/2enc" },
    { title: "Liquid Truth", year: "2017", url: "https://boxd.it/heGe" },
    { title: "Recife Assombrado", year: "2019", url: "https://boxd.it/o4wi" },
    { title: "Mad about Her", year: "2016", url: "https://boxd.it/di9A" },
    { title: "D.P.A. Detetives do Prédio Azul - O Filme", year: "2017", url: "https://boxd.it/dEKo" },
    { title: "Um Dia Cinco Estrelas", year: "2023", url: "https://boxd.it/FdCy" },
    { title: "Tração", year: "2023", url: "https://boxd.it/FZUK" },
    { title: "Odeio o Dia dos Namorados", year: "2013", url: "https://boxd.it/63L6" },
    { title: "Quatro Amigas Numa Fria", year: "2022", url: "https://boxd.it/xorq" },
    { title: "Rich in Love", year: "2020", url: "https://boxd.it/oq4K" },
    { title: "A Pelada", year: "2014", url: "https://boxd.it/70iW" },
    { title: "Carandiru", year: "2003", url: "https://boxd.it/209g" },
    { title: "Meu Nome é Gal", year: "2023", url: "https://boxd.it/zuAM" },
    { title: "The Doorman", year: "2023", url: "https://boxd.it/HxWW" },
    { title: "Uma Fada Veio Me Visitar", year: "2023", url: "https://boxd.it/DCbI" },
    { title: "Barraco de Família", year: "2023", url: "https://boxd.it/BNYs" },
    { title: "Neon Heart", year: "2023", url: "https://boxd.it/EamK" },
    { title: "Maior que o Mundo", year: "2022", url: "https://boxd.it/xjwK" },
    { title: "The Accident", year: "2023", url: "https://boxd.it/CQFK" },
    { title: "Mato ou Morro", year: "", url: "https://boxd.it/zoz4" },
    { title: "Mamonas Assassinas: The Movie", year: "2023", url: "https://boxd.it/IlxW" },
    { title: "Apaixonada", year: "2024", url: "https://boxd.it/IMGc" },
    { title: "Minha Irmã e Eu", year: "2023", url: "https://boxd.it/E9yg" },
    { title: "Go to Work You Bum!", year: "1973", url: "https://boxd.it/am0c" },
    { title: "Lula, the Son of Brazil", year: "2009", url: "https://boxd.it/U1S" },
    { title: "Shooting My Life's Script", year: "2024", url: "https://boxd.it/zA7Q" },
    { title: "Dear Death: The Movie", year: "2017", url: "https://boxd.it/uiX0" },
    { title: "I'd Receive the Worst News from Your Beautiful Lips", year: "2011", url: "https://boxd.it/48CE" },
    { title: "The Herb of the Rat", year: "2008", url: "https://boxd.it/zsS" },
    { title: "Cat's Cradle", year: "2002", url: "https://boxd.it/MGI" },
    { title: "BR 716", year: "2016", url: "https://boxd.it/eBOE" },
    { title: "Sonho de Verão", year: "1990", url: "https://boxd.it/2qfu" },
    { title: "The Asphalt Kiss", year: "2018", url: "https://boxd.it/hkyg" },
    { title: "A Happy Family", year: "2023", url: "https://boxd.it/HoQ6" },
    { title: "Music for Bleeding Hearts", year: "2019", url: "https://boxd.it/nSQ6" },
    { title: "Partiu América", year: "2024", url: "https://boxd.it/FP8Q" },
    { title: "Príncipe Lu e a Lenda do Dragão", year: "2024", url: "https://boxd.it/F1ta" },
    { title: "Getulio", year: "2014", url: "https://boxd.it/7GOA" },
    { title: "Water Pigs", year: "2020", url: "https://boxd.it/rb3I" },
    { title: "Motel Destino", year: "2024", url: "https://boxd.it/HXMo" },
    { title: "SDL - A Batalha Musical", year: "2024", url: "https://boxd.it/MxWM" },
    { title: "Dois + Dois", year: "2021", url: "https://boxd.it/w8Tw" },
    { title: "Vovó Ninja", year: "2024", url: "https://boxd.it/zsf8" },
    { title: "Licença para Enlouquecer", year: "2024", url: "https://boxd.it/H4qi" },
    { title: "Dry Movie", year: "2005", url: "https://boxd.it/10LW" },
    { title: "Invisible Life", year: "2019", url: "https://boxd.it/k1JU" },
    { title: "Galeria Futuro", year: "2021", url: "https://boxd.it/xQCw" },
    { title: "The Clown's Daughter", year: "2022", url: "https://boxd.it/CQFU" },
    { title: "High Expectations", year: "2017", url: "https://boxd.it/hfWW" },
    { title: "Brainstorm", year: "2000", url: "https://boxd.it/vlo" },
    { title: "Cinema, Aspirins and Vultures", year: "2005", url: "https://boxd.it/UwG" },
    { title: "Rat Fever", year: "2012", url: "https://boxd.it/4kek" },
    { title: "Os Porralokinhas", year: "2007", url: "https://boxd.it/pGPE" },
    { title: "Virgínia e Adelaide", year: "2024", url: "https://boxd.it/JZCO" },
    { title: "The Other Side of the Street", year: "2004", url: "https://boxd.it/2GWa" },
    { title: "Bury Your Dead", year: "2024", url: "https://boxd.it/zU8Y" },
    { title: "Charcoal", year: "2022", url: "https://boxd.it/wVge" },
    { title: "Jean Charles", year: "2009", url: "https://boxd.it/1op6" },
    { title: "Toll", year: "2023", url: "https://boxd.it/yQpO" },
    { title: "Bionic", year: "2024", url: "https://boxd.it/CM6G" },
    { title: "Nos Embalos de Ipanema", year: "1979", url: "https://boxd.it/7SQo" },
    { title: "Primeiro Dia de um Ano Qualquer", year: "2013", url: "https://boxd.it/73XI" },
    { title: "The Man Who Challenged the Devil", year: "2007", url: "https://boxd.it/1FBy" },
    { title: "In Therapy 2", year: "2015", url: "https://boxd.it/6J8g" },
    { title: "Traces of Love", year: "2024", url: "https://boxd.it/FWLK" },
    { title: "They Don't Wear Black Tie", year: "1981", url: "https://boxd.it/66nQ" },
    { title: "Curupira: O Demônio da Floresta", year: "2021", url: "https://boxd.it/xtn4" },
    { title: "The Best Friend", year: "2024", url: "https://boxd.it/IOVo" },
    { title: "Same Old West", year: "2024", url: "https://boxd.it/OapE" },
    { title: "Captains of the Sands", year: "2011", url: "https://boxd.it/2Xvq" },
    { title: "Bittersweet Rain", year: "2022", url: "https://boxd.it/CqBs" },
    { title: "Get the Goat", year: "2021", url: "https://boxd.it/u5rA" },
    { title: "The Seamstress", year: "2017", url: "https://boxd.it/h4VS" },
    { title: "An Extremely Nutty Teacher", year: "2011", url: "https://boxd.it/2RmW" },
    { title: "In Therapy", year: "2009", url: "https://boxd.it/1nKW" },
    { title: "California", year: "2015", url: "https://boxd.it/cnBi" },
    { title: "The Nutty Boy 2", year: "1998", url: "https://boxd.it/75cO" },
    { title: "Great Sertão", year: "2023", url: "https://boxd.it/FuWq" },
    { title: "River of Desire", year: "2022", url: "https://boxd.it/sIXm" },
    { title: "Mars One", year: "2022", url: "https://boxd.it/yoPa" },
    { title: "Tattoo", year: "2013", url: "https://boxd.it/6IEK" },
    { title: "Kill Me Please", year: "2015", url: "https://boxd.it/cbcA" },
    { title: "Coisa de Novela", year: "2025", url: "https://boxd.it/RTq4" },
    { title: "That's It", year: "2008", url: "https://boxd.it/1cao" },
    { title: "Cidade; Campo", year: "2024", url: "https://boxd.it/s6sK" },
    { title: "Oratório", year: "", url: "https://boxd.it/UMSQ" },
    { title: "Twins", year: "1999", url: "https://boxd.it/7GVw" },
    { title: "City of Men", year: "2007", url: "https://boxd.it/20Zm" },
    { title: "Neon Bull", year: "2015", url: "https://boxd.it/a6Ke" },
    { title: "Divine Love", year: "2019", url: "https://boxd.it/iegC" },
    { title: "Bald Mountain", year: "2013", url: "https://boxd.it/6Jws" },
    { title: "Made in China", year: "2014", url: "https://boxd.it/9sZS" },
    { title: "For Sale or Rent", year: "2013", url: "https://boxd.it/6m38" },
    { title: "Quarto do Pânico", year: "2025", url: "https://boxd.it/S0KU" },
    { title: "Uma Escola Atrapalhada", year: "1990", url: "https://boxd.it/4AJo" },
    { title: "Five Júlias", year: "2026", url: "https://boxd.it/OyFc" },
    { title: "Ten Reasons to Die After You", year: "2026", url: "https://boxd.it/UbGy" },
    { title: "Assalto à Brasileira", year: "2025", url: "https://boxd.it/Rph2" },
    { title: "Traição Entre Amigas", year: "2025", url: "https://boxd.it/GNUK" },
    { title: "Rio de Sangue", year: "2026", url: "https://boxd.it/Q8Zk" },
    { title: "Yellow Cake", year: "2026", url: "https://boxd.it/VteO" },
    { title: "A Vilã das Nove", year: "2024", url: "https://boxd.it/DpuW" },
    { title: "The Book of Delights", year: "2020", url: "https://boxd.it/mqBA" },
    { title: "Outlaw", year: "2024", url: "https://boxd.it/J13u" },
    { title: "45 do Segundo Tempo", year: "2022", url: "https://boxd.it/lSAy" },
    { title: "O Velho Fusca", year: "2026", url: "https://boxd.it/RDtQ" },
    { title: "Minha Querida Alice", year: "", url: "https://boxd.it/Tvz6" },
    { title: "Streets of Glória", year: "2024", url: "https://boxd.it/GSu8" },
    { title: "All the Reasons to Forget", year: "2017", url: "https://boxd.it/hbOk" },
    { title: "45 Days Away from You", year: "2018", url: "https://boxd.it/kCJC" },
    { title: "Astral City: A Spiritual Journey", year: "2010", url: "https://boxd.it/zfE" },
    { title: "Astral City 2: The Messengers", year: "2024", url: "https://boxd.it/BXNk" },
    { title: "Pecadora", year: "2026", url: "https://boxd.it/RUHU" },
    { title: "The King of the Fair", year: "2025", url: "https://boxd.it/MwmI" },
    { title: "Chacrinha: O Velho Guerreiro", year: "2018", url: "https://boxd.it/iu0q" },
    { title: "Tired of Being a Nerd", year: "2026", url: "https://boxd.it/GYyg" },
    { title: "Pelé: Birth of a Legend", year: "2016", url: "https://boxd.it/7dFE" },
    { title: "Narcisa's Will", year: "2025", url: "https://boxd.it/Tr5G" },
    { title: "Treason", year: "1998", url: "https://boxd.it/8cNO" },
    { title: "Undercover Party Crasher", year: "2025", url: "https://boxd.it/IIfw" },
    { title: "Hour of the Star", year: "1985", url: "https://boxd.it/XUQ" },
    { title: "The Caretaker", year: "2016", url: "https://boxd.it/dche" },
    { title: "Little Creatures", year: "2025", url: "https://boxd.it/NUE4" },
    { title: "Fuse", year: "2024", url: "https://boxd.it/KxVg" },
    { title: "Os Emergentes", year: "2026", url: "https://boxd.it/TqLQ" },
    { title: "Brazilian Western", year: "2013", url: "https://boxd.it/5Taa" },
    { title: "Medusa", year: "2021", url: "https://boxd.it/uVtI" },
    { title: "Voltei na Foto", year: "2026", url: "https://boxd.it/WtRS" },
    { title: "Vai Dar Nada", year: "2022", url: "https://boxd.it/xCLY" },
    {
      title: "Os Desafinados",
      rawTitle: "Slightly Out of Tune",
      year: "2008",
      imdbId: "tt0456122",
      poster: "https://images.metahub.space/poster/medium/tt0456122/img",
      url: "https://boxd.it/uqM",
      suggestedBy: "Kobas",
      description:
        "Nos anos 60, cinco jovens músicos cariocas da Bossa Nova embarcam para Nova York sonhando em tocar no Carnegie Hall, entre paixões, fama e os dilemas da ditadura no Brasil."
    },
    {
      title: "O Homem de Ouro",
      rawTitle: "O Homem de Ouro",
      year: "2025",
      imdbId: "tt28657715",
      poster: "https://images.metahub.space/poster/medium/tt28657715/img",
      url: "https://boxd.it/iH6m",
      suggestedBy: "Kobas",
      description:
        "Cinebiografia policial sobre Mariel Mariscot, ex-policial do esquadrão da morte carioca nos anos 60 e 70, narrada pelo olhar das pessoas marcadas por sua trajetória."
    },
    {
      title: "Verão da Lata",
      rawTitle: "Summer High",
      year: "2026",
      imdbId: "tt40423349",
      poster: "https://images.metahub.space/poster/medium/tt40423349/img",
      url: "https://boxd.it/ZaYQ",
      suggestedBy: "Kobas",
      description:
        "No Rio de Janeiro do verão de 1987, milhares de latas de maconha aparecem nas praias cariocas, desencadeando uma corrida caótica pelo “ouro verde” entre policiais, traficantes e oportunistas."
    },
    {
      title: "Virtuosas",
      rawTitle: "Virtuous Women",
      year: "2025",
      imdbId: "tt33481268",
      poster: "https://images.metahub.space/poster/medium/tt33481268/img",
      url: "https://boxd.it/SxAy",
      suggestedBy: "Fruet",
      description:
        "Mulheres selecionadas para um retiro VIP de empoderamento cristão embarcam em busca de sua melhor versão, mas o encontro logo se transforma em uma jornada absurda e perigosa."
    },
    {
      title: "Veneza",
      rawTitle: "Venice",
      year: "2019",
      imdbId: "tt7893570",
      poster: "https://images.metahub.space/poster/medium/tt7893570/img",
      url: "https://boxd.it/iE7w",
      suggestedBy: "Kobas",
      description:
        "Gringa, dona cega e doente de um bordel no interior, sonha em viajar a Veneza para reencontrar seu grande amor. Sem recursos, suas funcionárias criam um plano fantástico para realizar seu último desejo."
    }
  ];

  const ptTitleCache = new Map();
  const ptWikiCache = new Map();
  const ptDescCache = new Map();
  const tmdbDetailCache = new Map();
  const searchOverviewCache = new Map();

  let cloudPendingMovies = [];
  let cloudApprovedMovies = [];
  let isLoadingCloud = false;
  let hasLoadedCloud = false;
  let selectedCandidate = null;
  let denyingMovieId = null;
  let searchSeq = 0;
  let searchDebounce = null;
  let isSubmitting = false;

  function norm(s) {
    return String(s || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  }

  function esc(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function toast(msg) {
    if (typeof window.showToast === "function") {
      window.showToast(msg);
    }
  }

  function getCurrentSession() {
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

  function isAdminUser() {
    const sess = getCurrentSession();
    return Boolean(sess && String(sess.username || "").toLowerCase().trim() === ADMIN_USERNAME);
  }

  function yearsMatch(a, b) {
    const ya = Number(a);
    const yb = Number(b);
    if (!ya || !yb) return true;
    return Math.abs(ya - yb) <= 1;
  }

  function mapRowToMovie(row) {
    return {
      id: row.id,
      imdbId: row.imdb_id || "",
      title: row.title || "",
      rawTitle: row.raw_title || row.title || "",
      year: row.year || "",
      poster: row.poster || (row.imdb_id ? `https://images.metahub.space/poster/medium/${row.imdb_id}/img` : ""),
      url: row.letterboxd_url || (row.imdb_id ? `https://letterboxd.com/imdb/${encodeURIComponent(row.imdb_id)}/` : LETTERBOXD_LIST_URL),
      description: row.description || "",
      status: row.status || "pending",
      suggestedBy: row.suggested_by || row.suggested_by_username || "Alguém",
      suggestedByUsername: String(row.suggested_by_username || "").toLowerCase().trim(),
      note: row.note || "",
      denyReason: row.deny_reason || "",
      createdAt: row.created_at || "",
      reviewedAt: row.reviewed_at || ""
    };
  }

  function getWatchedTitleSet() {
    const set = new Set();
    try {
      const movies = (typeof state !== "undefined" && Array.isArray(state.allMovies))
        ? state.allMovies
        : [];
      movies.forEach(m => {
        const title = typeof m === "string" ? m : (m && m.title ? m.title : "");
        if (!title) return;
        set.add(norm(title));
        const cleaned = title.replace(/\s*\(\d{4}\)\s*$/, "").trim();
        if (cleaned) set.add(norm(cleaned));
      });
    } catch (_) {}
    return set;
  }

  function entriesMatch(a, b) {
    const idA = String(a.imdbId || "").toLowerCase();
    const idB = String(b.imdbId || "").toLowerCase();
    if (idA && idB && idA === idB) return true;
    const tA = norm(a.title);
    const rA = norm(a.rawTitle || "");
    const tB = norm(b.title);
    const rB = norm(b.rawTitle || "");
    const hit =
      (tA && (tA === tB || (rB && tA === rB))) ||
      (rA && (rA === tB || (rB && rA === rB)));
    return hit && yearsMatch(a.year, b.year);
  }

  function getCombinedApprovedMovies() {
    const list = BASELINE_BACKLOG_MOVIES.slice();
    cloudApprovedMovies.forEach(cm => {
      const existingIdx = list.findIndex(bm => entriesMatch(bm, cm));
      if (existingIdx >= 0) {
        list.splice(existingIdx, 1);
      }
      list.push(cm);
    });
    return list;
  }

  function getDuplicateReason(imdbId, ptTitle, rawName, year, originalTitle = "") {
    const tPt = norm(ptTitle);
    const tRaw = norm(rawName);
    const tOrig = norm(originalTitle);
    const watchedSet = getWatchedTitleSet();
    if (
      (tPt && watchedSet.has(tPt)) ||
      (tRaw && watchedSet.has(tRaw)) ||
      (tOrig && watchedSet.has(tOrig))
    ) {
      return { type: "watched", label: "Já assistido" };
    }
    const candidates = [{ imdbId, title: ptTitle, rawTitle: rawName, year }];
    if (tOrig && tOrig !== tPt && tOrig !== tRaw) {
      candidates.push({ imdbId, title: originalTitle, rawTitle: rawName, year });
    }
    if (getCombinedApprovedMovies().some(m => candidates.some(c => entriesMatch(m, c)))) {
      return { type: "backlog", label: "No backlog" };
    }
    if (cloudPendingMovies.some(m => candidates.some(c => entriesMatch(m, c)))) {
      return { type: "pending", label: "Já sugerido" };
    }
    return null;
  }

  // ==================== TMDB API (PT-BR) ====================
  async function tmdbFetch(path) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 6000);
      const res = await fetch(`${TMDB_API_BASE}${path}`, {
        headers: {
          Authorization: `Bearer ${TMDB_READ_TOKEN}`,
          Accept: "application/json"
        },
        signal: ctrl.signal
      });
      clearTimeout(timer);
      if (!res.ok) return null;
      return await res.json();
    } catch (_) {
      return null;
    }
  }

  async function fetchTmdbMovieDetails(tmdbId) {
    const key = String(tmdbId || "").trim();
    if (!key) return null;
    if (tmdbDetailCache.has(key)) return tmdbDetailCache.get(key);

    const data = await tmdbFetch(`/movie/${encodeURIComponent(key)}?language=pt-BR&append_to_response=external_ids`);
    if (!data) return null;

    let overview = String(data.overview || "").trim();
    if (!overview) {
      const enData = await tmdbFetch(`/movie/${encodeURIComponent(key)}?language=en-US`);
      const enOverview = String(enData?.overview || "").trim();
      if (enOverview) {
        overview = (await translateEnToPtBr(enOverview)) || enOverview;
      }
    }

    const details = {
      tmdbId: key,
      imdbId: String(data.external_ids?.imdb_id || data.imdb_id || "").trim(),
      overview,
      title: String(data.title || "").trim(),
      originalTitle: String(data.original_title || "").trim()
    };
    tmdbDetailCache.set(key, details);
    return details;
  }

  async function findTmdbOverviewByImdb(imdbId) {
    if (!/^tt\d+$/i.test(imdbId)) return "";
    const data = await tmdbFetch(`/find/${encodeURIComponent(imdbId)}?external_source=imdb_id&language=pt-BR`);
    const hit = data && Array.isArray(data.movie_results) ? data.movie_results[0] : null;
    return String(hit?.overview || "").trim();
  }

  // ==================== BUSCA PT-BR (WIKIDATA + WIKIPÉDIA PT) ====================
  async function resolvePtBrTitles(imdbIds) {
    const missing = imdbIds.filter(id => /^tt\d+$/i.test(id) && !ptTitleCache.has(id));
    if (!missing.length) return;
    const values = missing.map(id => `"${id}"`).join(" ");
    const sparql =
      `SELECT ?imdb ?ptbr ?pt ?orig ?descBr ?descPt ?article WHERE { VALUES ?imdb { ${values} } ` +
      `?item wdt:P345 ?imdb . ` +
      `OPTIONAL { ?item rdfs:label ?ptbr FILTER(LANG(?ptbr) = "pt-br") } ` +
      `OPTIONAL { ?item rdfs:label ?pt FILTER(LANG(?pt) = "pt") } ` +
      `OPTIONAL { ?item wdt:P1476 ?orig FILTER(LANG(?orig) = "pt" || LANG(?orig) = "pt-br") } ` +
      `OPTIONAL { ?item schema:description ?descBr FILTER(LANG(?descBr) = "pt-br") } ` +
      `OPTIONAL { ?item schema:description ?descPt FILTER(LANG(?descPt) = "pt") } ` +
      `OPTIONAL { ?article schema:about ?item ; schema:isPartOf <https://pt.wikipedia.org/> . } }`;
    const url = "https://query.wikidata.org/sparql?format=json&origin=*&query=" + encodeURIComponent(sparql);
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 5000);
      const res = await fetch(url, { signal: ctrl.signal });
      clearTimeout(timer);
      if (!res.ok) return;
      const data = await res.json();
      const bindings = (data && data.results && data.results.bindings) || [];
      bindings.forEach(b => {
        const id = b.imdb && b.imdb.value;
        if (!id) return;
        const ptTitle =
          (b.orig && b.orig.value) ||
          (b.ptbr && b.ptbr.value) ||
          (b.pt && b.pt.value) ||
          "";
        if (ptTitle && !ptTitleCache.has(id)) {
          ptTitleCache.set(id, ptTitle.trim());
        }
        const ptDesc =
          (b.descBr && b.descBr.value) ||
          (b.descPt && b.descPt.value) ||
          "";
        if (ptDesc && !ptDescCache.has(id)) {
          ptDescCache.set(id, ptDesc.trim());
        }
        const articleUrl = b.article && b.article.value;
        if (articleUrl && articleUrl.includes("/wiki/") && !ptWikiCache.has(id)) {
          const slug = articleUrl.split("/wiki/")[1];
          if (slug) ptWikiCache.set(id, slug);
        }
      });
    } catch (_) {}
  }

  function clipForTranslation(text, maxLen = 460) {
    const clean = String(text || "").replace(/\s+/g, " ").trim();
    if (clean.length <= maxLen) return clean;
    const slice = clean.slice(0, maxLen);
    const lastSent = Math.max(slice.lastIndexOf(". "), slice.lastIndexOf("! "), slice.lastIndexOf("? "));
    if (lastSent > 140) return slice.slice(0, lastSent + 1).trim();
    const lastSpace = slice.lastIndexOf(" ");
    return (lastSpace > 140 ? slice.slice(0, lastSpace) : slice).trim();
  }

  async function translateEnToPtBr(text) {
    const clipped = clipForTranslation(text, 460);
    if (!clipped) return "";
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 5000);
      const url = `https://api.mymemory.translated.net/get?langpair=en|pt-BR&q=${encodeURIComponent(clipped)}`;
      const res = await fetch(url, { signal: ctrl.signal });
      clearTimeout(timer);
      if (!res.ok) return "";
      const data = await res.json();
      if (!data || Number(data.responseStatus) !== 200) return "";
      const translated = String(data.responseData?.translatedText || "").trim();
      if (!translated || /MYMEMORY WARNING|QUERY LENGTH LIMIT/i.test(translated)) {
        return "";
      }
      return translated;
    } catch (_) {
      return "";
    }
  }

  async function resolvePtBrDescription(imdbId, tmdbId = "") {
    if (tmdbId) {
      const details = await fetchTmdbMovieDetails(tmdbId);
      if (details && details.overview) {
        if (imdbId) ptDescCache.set(imdbId, details.overview);
        return details.overview;
      }
    }

    if (imdbId) {
      const cached = ptDescCache.get(imdbId) || "";
      if (cached.length > 55) return cached;

      const tmdbOverview = await findTmdbOverviewByImdb(imdbId);
      if (tmdbOverview) {
        ptDescCache.set(imdbId, tmdbOverview);
        return tmdbOverview;
      }
    }

    if (!imdbId) return "";

    try {
      await resolvePtBrTitles([imdbId]);
    } catch (_) {}

    const slug = ptWikiCache.get(imdbId);
    if (slug) {
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 5000);
        const res = await fetch(`https://pt.wikipedia.org/api/rest_v1/page/summary/${slug}`, { signal: ctrl.signal });
        clearTimeout(timer);
        if (res.ok) {
          const data = await res.json();
          const extract = data && data.extract ? String(data.extract).trim() : "";
          if (extract) {
            ptDescCache.set(imdbId, extract);
            return extract;
          }
        }
      } catch (_) {}
    }

    const wdDesc = ptDescCache.get(imdbId) || "";
    let metaDesc = "";

    if (/^tt\d+$/i.test(imdbId)) {
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 5000);
        const res = await fetch(`https://v3-cinemeta.strem.io/meta/movie/${encodeURIComponent(imdbId)}.json`, { signal: ctrl.signal });
        clearTimeout(timer);
        if (res.ok) {
          const data = await res.json();
          metaDesc = data && data.meta && data.meta.description ? String(data.meta.description).trim() : "";
        }
      } catch (_) {}
    }

    if (metaDesc) {
      const translated = await translateEnToPtBr(metaDesc);
      if (translated) {
        ptDescCache.set(imdbId, translated);
        return translated;
      }
    }

    if (wdDesc) return wdDesc;
    if (metaDesc) {
      ptDescCache.set(imdbId, metaDesc);
      return metaDesc;
    }

    return "";
  }

  // ==================== SUPABASE SYNC & PUSH ====================
  async function refreshFromCloud(silent = false) {
    if (isLoadingCloud || typeof SUPABASE_URL === "undefined" || typeof getSupabaseHeaders !== "function") {
      renderAll();
      return false;
    }
    isLoadingCloud = true;
    try {
      const url =
        `${SUPABASE_URL}/rest/v1/backlog_movies` +
        `?status=in.(pending,approved)&order=created_at.asc&limit=500`;
      const res = await fetch(url, {
        method: "GET",
        headers: getSupabaseHeaders()
      });
      if (!res.ok) {
        if (!silent) console.warn("[Backlog] Falha ao carregar backlog_movies:", res.status);
        renderAll();
        return false;
      }
      const rows = await res.json();
      const mapped = (Array.isArray(rows) ? rows : []).map(mapRowToMovie);

      cloudPendingMovies = mapped
        .filter(m => m.status === "pending")
        .reverse();

      cloudApprovedMovies = mapped
        .filter(m => m.status === "approved")
        .sort((a, b) => {
          const ta = Date.parse(a.reviewedAt || a.createdAt || "") || 0;
          const tb = Date.parse(b.reviewedAt || b.createdAt || "") || 0;
          return ta - tb;
        });

      hasLoadedCloud = true;
      renderAll();
      return true;
    } catch (_) {
      renderAll();
      return false;
    } finally {
      isLoadingCloud = false;
    }
  }

  async function triggerBacklogPush({ targetUsername, action, movieTitle, reason }) {
    const sess = getCurrentSession();
    if (!sess || !isAdminUser() || !sess.pinHash || !targetUsername) return;
    if (typeof SUPABASE_URL === "undefined" || typeof getSupabaseHeaders !== "function") return;
    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/backlog-push`, {
        method: "POST",
        headers: getSupabaseHeaders(),
        body: JSON.stringify({
          adminUsername: sess.username,
          adminPinHash: sess.pinHash,
          targetUsername,
          action,
          movieTitle,
          reason: reason || ""
        })
      });
      if (!res.ok) {
        console.warn("[Backlog Push] Edge function respondeu:", res.status);
      }
    } catch (err) {
      console.warn("[Backlog Push] Falha ao acionar notificação:", err);
    }
  }

  // ==================== RENDERIZAÇÃO ====================
  function updateAdminBacklogBadge() {
    const badgeBtn = document.getElementById("btn-nav-backlog-badge");
    const badgeCount = document.getElementById("nav-backlog-badge-count");
    if (!badgeBtn || !badgeCount) return;

    const count = cloudPendingMovies.length;
    const show = isAdminUser() && count > 0;
    badgeBtn.classList.toggle("hidden", !show);
    if (show) {
      badgeCount.textContent = String(count);
      const label =
        count === 1
          ? "1 filme pendente para adicionar ao Backlog"
          : `${count} filmes pendentes para adicionar ao Backlog`;
      badgeBtn.setAttribute("title", label);
      badgeBtn.setAttribute("aria-label", label);
    }
  }

  function renderRecentConfirmedList() {
    const recentEl = document.getElementById("backlog-recent-list");
    if (!recentEl) return;

    const recent = getCombinedApprovedMovies().slice(-5).reverse();
    if (!recent.length) {
      recentEl.innerHTML = `<p class="leaderboard-empty">Nenhum filme confirmado no backlog ainda.</p>`;
      return;
    }

    recentEl.innerHTML = recent.map(m => {
      const poster = m.poster || (m.imdbId ? `https://images.metahub.space/poster/medium/${m.imdbId}/img` : "assets/icon.jpg");
      const lbUrl = m.url || (m.imdbId ? `https://letterboxd.com/imdb/${encodeURIComponent(m.imdbId)}/` : LETTERBOXD_LIST_URL);
      const descHtml = m.description ? `<p class="backlog-movie-desc">${esc(m.description)}</p>` : "";
      const metaText = `${esc(m.year || "—")}${m.suggestedBy ? ` • sugerido por ${esc(m.suggestedBy)}` : " • No backlog"}`;

      return `
        <article class="backlog-movie-card">
          <div class="backlog-movie-top">
            <img class="backlog-poster" src="${esc(poster)}" alt="${esc(m.title)}" referrerpolicy="no-referrer" onerror="this.src='assets/icon.jpg'" />
            <div class="backlog-item-info">
              <span class="backlog-item-title">${esc(m.title)}</span>
              <span class="backlog-item-meta">${metaText}</span>
            </div>
            <a class="backlog-member-link" href="${esc(lbUrl)}" target="_blank" rel="noopener noreferrer" title="Abrir no Letterboxd" aria-label="Abrir ${esc(m.title)} no Letterboxd">
              ↗
            </a>
          </div>
          ${descHtml}
        </article>
      `;
    }).join("");
  }

  function renderBacklogQueue() {
    const adminCard = document.getElementById("backlog-admin-queue-card");
    const countEl = document.getElementById("backlog-pending-count");
    const csvBtn = document.getElementById("btn-export-csv");
    const listEl = document.getElementById("backlog-list");

    const admin = isAdminUser();
    adminCard?.classList.toggle("hidden", !admin);

    if (countEl) {
      countEl.textContent = String(cloudPendingMovies.length);
    }
    if (csvBtn) {
      csvBtn.classList.toggle("hidden", !(admin && cloudPendingMovies.length > 0));
    }

    if (!admin || !listEl) return;

    if (!cloudPendingMovies.length) {
      listEl.innerHTML = `<p class="leaderboard-empty">Nenhum filme pendente na fila. Tudo já foi adicionado ao Letterboxd!</p>`;
      return;
    }

    listEl.innerHTML = cloudPendingMovies.map(m => {
      const lbUrl = m.url || (m.imdbId ? `https://letterboxd.com/imdb/${encodeURIComponent(m.imdbId)}/` : LETTERBOXD_LIST_URL);
      const noteHtml = m.note ? `<span class="backlog-item-note">“${esc(m.note)}”</span>` : "";

      return `
        <article class="backlog-movie-card" data-row-id="${esc(m.id)}">
          <div class="backlog-movie-top">
            <img class="backlog-poster" src="${esc(m.poster || "assets/icon.jpg")}" alt="${esc(m.title)}" referrerpolicy="no-referrer" onerror="this.src='assets/icon.jpg'" />
            <div class="backlog-item-info">
              <span class="backlog-item-title">${esc(m.title)}</span>
              <span class="backlog-item-meta">${esc(m.year || "—")} • sugerido por ${esc(m.suggestedBy || "Alguém")}</span>
              ${noteHtml}
            </div>
            <span class="backlog-status-badge is-pending">Pendente</span>
          </div>
          <div class="backlog-admin-actions">
            <a class="backlog-act-btn backlog-act-lb" href="${esc(lbUrl)}" target="_blank" rel="noopener noreferrer">
              <span class="backlog-lb-dots" aria-hidden="true">
                <span style="background:#FF8000;"></span>
                <span style="background:#00E054;"></span>
                <span style="background:#40BCF4;"></span>
              </span>
              <span>Letterboxd ↗</span>
            </a>
            <button type="button" class="backlog-act-btn backlog-act-approve" data-approve="${esc(m.id)}">
              ✓ Adicionado
            </button>
            <button type="button" class="backlog-act-btn backlog-act-remove" data-remove="${esc(m.id)}" aria-label="Negar sugestão" title="Negar sugestão">
              ✕
            </button>
          </div>
        </article>
      `;
    }).join("");
  }

  function renderAll() {
    updateAdminBacklogBadge();
    renderBacklogQueue();
    renderRecentConfirmedList();
  }

  // ==================== AÇÕES: BUSCA, SUGESTÃO, APROVAÇÃO, NEGAÇÃO ====================
  function clearSearch() {
    const searchInput = document.getElementById("backlog-search-input");
    const clearBtn = document.getElementById("btn-backlog-clear-search");
    const resultsEl = document.getElementById("backlog-search-results");
    const hintEl = document.getElementById("backlog-search-hint");
    if (searchInput) searchInput.value = "";
    clearBtn?.classList.add("hidden");
    if (resultsEl) {
      resultsEl.innerHTML = "";
      resultsEl.classList.add("hidden");
    }
    hintEl?.classList.remove("hidden");
  }

  async function runMovieSearch(query) {
    const resultsEl = document.getElementById("backlog-search-results");
    const hintEl = document.getElementById("backlog-search-hint");
    if (!resultsEl) return;

    const mySeq = ++searchSeq;
    resultsEl.classList.remove("hidden");
    hintEl?.classList.add("hidden");
    resultsEl.innerHTML = `<p class="leaderboard-empty" style="margin:6px 0;">Buscando filmes...</p>`;

    try {
      const [ptData, enData] = await Promise.all([
        tmdbFetch(`/search/movie?language=pt-BR&include_adult=false&query=${encodeURIComponent(query)}`),
        tmdbFetch(`/search/movie?language=en-US&include_adult=false&query=${encodeURIComponent(query)}`)
      ]);
      if (mySeq !== searchSeq) return;
      if (!ptData) throw new Error("TMDB unavailable");

      const enTitleById = new Map(
        (Array.isArray(enData?.results) ? enData.results : []).map(m => [m.id, m.title || ""])
      );
      const metas = (Array.isArray(ptData.results) ? ptData.results : []).slice(0, 6);

      if (!metas.length) {
        resultsEl.innerHTML = `<p class="leaderboard-empty" style="margin:6px 0;">Nenhum filme encontrado para “${esc(query)}”.</p>`;
        return;
      }

      resultsEl.innerHTML = metas.map(m => {
        const tmdbId = String(m.id || "");
        const ptTitle = String(m.title || m.original_title || "");
        const origTitle = String(m.original_title || ptTitle);
        const enTitle = String(enTitleById.get(m.id) || origTitle || ptTitle);
        const year = String(m.release_date || "").slice(0, 4);
        const poster = m.poster_path ? `${TMDB_IMG_BASE}${m.poster_path}` : "assets/icon.jpg";
        const overview = String(m.overview || "").trim();
        if (tmdbId && overview) {
          searchOverviewCache.set(tmdbId, overview);
        }

        const dup = getDuplicateReason("", ptTitle, enTitle, year, origTitle);
        const badge = dup
          ? `<span class="backlog-status-badge is-${dup.type}">${esc(dup.label)}</span>`
          : `<span class="backlog-status-badge is-add">+ Sugerir</span>`;
        const hasDiffOrig = norm(ptTitle) !== norm(origTitle);
        const metaLine = `${esc(year || "Ano desconhecido")}${hasDiffOrig ? ` • ${esc(origTitle)}` : ""}`;

        return `
          <button
            type="button"
            class="backlog-result-item"
            ${dup ? "disabled" : ""}
            data-tmdb="${esc(tmdbId)}"
            data-title="${esc(ptTitle)}"
            data-raw-title="${esc(enTitle)}"
            data-orig-title="${esc(origTitle)}"
            data-year="${esc(year)}"
            data-poster="${esc(poster)}"
          >
            <img class="backlog-poster" src="${esc(poster)}" alt="${esc(ptTitle)}" referrerpolicy="no-referrer" onerror="this.src='assets/icon.jpg'" />
            <div class="backlog-item-info">
              <span class="backlog-item-title">${esc(ptTitle)}</span>
              <span class="backlog-item-meta">${metaLine}</span>
            </div>
            ${badge}
          </button>
        `;
      }).join("");
    } catch (_) {
      if (mySeq !== searchSeq) return;
      resultsEl.innerHTML = `<p class="leaderboard-empty" style="margin:6px 0;">Não foi possível consultar o catálogo agora. Verifique a internet.</p>`;
    }
  }

  async function submitSuggestion() {
    if (!selectedCandidate || isSubmitting) return;
    const sess = getCurrentSession();
    if (!sess || !sess.username) {
      document.getElementById("modal-confirm-backlog")?.classList.add("hidden");
      document.getElementById("modal-profile-auth")?.classList.remove("hidden");
      toast("Entre na sua conta para sugerir filmes no Backlog.");
      return;
    }

    const submitBtn = document.getElementById("btn-confirm-send-backlog");
    isSubmitting = true;
    if (submitBtn) submitBtn.disabled = true;

    try {
      if (selectedCandidate.tmdbId && (!selectedCandidate.imdbId || !selectedCandidate.overview)) {
        try {
          const details = await Promise.race([
            fetchTmdbMovieDetails(selectedCandidate.tmdbId),
            new Promise(resolve => setTimeout(() => resolve(null), 4000))
          ]);
          if (details) {
            if (details.imdbId && !selectedCandidate.imdbId) selectedCandidate.imdbId = details.imdbId;
            if (details.overview && !selectedCandidate.overview) selectedCandidate.overview = details.overview;
          }
        } catch (_) {}
      }

      if (hasLoadedCloud) {
        await refreshFromCloud(true);
      }
      const dup = getDuplicateReason(
        selectedCandidate.imdbId,
        selectedCandidate.title,
        selectedCandidate.rawTitle,
        selectedCandidate.year,
        selectedCandidate.originalTitle || ""
      );
      if (dup) {
        toast(`Esse filme já consta como: ${dup.label}.`);
        document.getElementById("modal-confirm-backlog")?.classList.add("hidden");
        selectedCandidate = null;
        return;
      }

      const note = (document.getElementById("confirm-movie-note")?.value || "").trim();
      let description = selectedCandidate.overview || "";
      if (!description) {
        try {
          description = await Promise.race([
            resolvePtBrDescription(selectedCandidate.imdbId, selectedCandidate.tmdbId),
            new Promise(resolve => setTimeout(() => resolve(""), 5000))
          ]);
        } catch (_) {}
      }

      const lbUrl = selectedCandidate.imdbId
        ? `https://letterboxd.com/imdb/${encodeURIComponent(selectedCandidate.imdbId)}/`
        : selectedCandidate.tmdbId
          ? `https://letterboxd.com/tmdb/${encodeURIComponent(selectedCandidate.tmdbId)}/`
          : LETTERBOXD_LIST_URL;

      const payload = {
        imdb_id: selectedCandidate.imdbId || "",
        title: selectedCandidate.title || "",
        raw_title: selectedCandidate.rawTitle || selectedCandidate.title || "",
        year: selectedCandidate.year || "",
        poster: selectedCandidate.poster || "",
        letterboxd_url: lbUrl,
        description: description || "",
        status: "pending",
        suggested_by: sess.displayName || sess.username,
        suggested_by_username: String(sess.username || "").toLowerCase().trim(),
        note
      };

      const res = await fetch(`${SUPABASE_URL}/rest/v1/backlog_movies`, {
        method: "POST",
        headers: getSupabaseHeaders({ Prefer: "return=representation" }),
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        toast("Não foi possível enviar a sugestão agora.");
        return;
      }

      const inserted = await res.json();
      const row = Array.isArray(inserted) ? inserted[0] : inserted;
      if (row) {
        cloudPendingMovies.unshift(mapRowToMovie(row));
      } else {
        await refreshFromCloud(true);
      }

      const sentTitle = selectedCandidate.title;
      selectedCandidate = null;
      document.getElementById("modal-confirm-backlog")?.classList.add("hidden");
      clearSearch();
      renderAll();
      toast(`"${sentTitle}" enviado para o Backlog! 🎬`);
    } catch (_) {
      toast("Erro de conexão ao enviar sugestão.");
    } finally {
      isSubmitting = false;
      if (submitBtn) submitBtn.disabled = false;
    }
  }

  async function approveSuggestion(rowId, btnEl) {
    if (!isAdminUser()) return;
    const idx = cloudPendingMovies.findIndex(m => String(m.id) === String(rowId));
    if (idx < 0) return;
    const movie = cloudPendingMovies[idx];
    if (btnEl) btnEl.disabled = true;

    try {
      let desc = movie.description || "";
      if (!desc && movie.imdbId) {
        try {
          desc = await resolvePtBrDescription(movie.imdbId);
        } catch (_) {}
      }

      const reviewedAt = new Date().toISOString();
      const patch = { status: "approved", reviewed_at: reviewedAt };
      if (desc) patch.description = desc;

      const res = await fetch(
        `${SUPABASE_URL}/rest/v1/backlog_movies?id=eq.${encodeURIComponent(movie.id)}`,
        {
          method: "PATCH",
          headers: getSupabaseHeaders({ Prefer: "return=minimal" }),
          body: JSON.stringify(patch)
        }
      );

      if (!res.ok) {
        toast("Erro ao aprovar sugestão.");
        if (btnEl) btnEl.disabled = false;
        return;
      }

      cloudPendingMovies.splice(idx, 1);
      cloudApprovedMovies.push({
        ...movie,
        status: "approved",
        description: desc,
        reviewedAt
      });
      renderAll();
      toast(`"${movie.title}" adicionado ao Backlog! ✅`);

      triggerBacklogPush({
        targetUsername: movie.suggestedByUsername,
        action: "approve",
        movieTitle: movie.title
      });
    } catch (_) {
      toast("Erro de conexão ao aprovar.");
      if (btnEl) btnEl.disabled = false;
    }
  }

  async function denySuggestion() {
    if (!isAdminUser() || !denyingMovieId) return;
    const idx = cloudPendingMovies.findIndex(m => String(m.id) === String(denyingMovieId));
    const reason = (document.getElementById("deny-movie-reason")?.value || "").trim();
    const btnEl = document.getElementById("btn-confirm-deny-backlog");
    if (idx < 0) {
      document.getElementById("modal-deny-backlog")?.classList.add("hidden");
      denyingMovieId = null;
      return;
    }

    const movie = cloudPendingMovies[idx];
    if (btnEl) btnEl.disabled = true;

    try {
      const reviewedAt = new Date().toISOString();
      const res = await fetch(
        `${SUPABASE_URL}/rest/v1/backlog_movies?id=eq.${encodeURIComponent(movie.id)}`,
        {
          method: "PATCH",
          headers: getSupabaseHeaders({ Prefer: "return=minimal" }),
          body: JSON.stringify({
            status: "denied",
            deny_reason: reason,
            reviewed_at: reviewedAt
          })
        }
      );

      if (!res.ok) {
        toast("Erro ao negar sugestão.");
        return;
      }

      cloudPendingMovies.splice(idx, 1);
      denyingMovieId = null;
      document.getElementById("modal-deny-backlog")?.classList.add("hidden");
      renderAll();
      toast(`"${movie.title}" negado e removido da fila.`);

      triggerBacklogPush({
        targetUsername: movie.suggestedByUsername,
        action: "deny",
        movieTitle: movie.title,
        reason
      });
    } catch (_) {
      toast("Erro de conexão ao negar.");
    } finally {
      if (btnEl) btnEl.disabled = false;
    }
  }

  function exportPendingCsv() {
    if (!cloudPendingMovies.length) return;
    const rows = [["Title", "Year", "imdbID"]];
    cloudPendingMovies.forEach(m => {
      const safeTitle = `"${String(m.title || "").replace(/"/g, '""')}"`;
      rows.push([safeTitle, String(m.year || ""), String(m.imdbId || "")]);
    });
    const csv = rows.map(r => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "ovavat-backlog-pendentes.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast("CSV exportado! Pronto para importar no Letterboxd.");
  }

  // ==================== INICIALIZAÇÃO E EVENTOS ====================
  function bindBacklogEvents() {
    const searchInput = document.getElementById("backlog-search-input");
    const clearBtn = document.getElementById("btn-backlog-clear-search");
    const resultsEl = document.getElementById("backlog-search-results");
    const hintEl = document.getElementById("backlog-search-hint");

    clearBtn?.addEventListener("click", clearSearch);

    searchInput?.addEventListener("input", () => {
      const q = searchInput.value.trim();
      clearBtn?.classList.toggle("hidden", !q);
      clearTimeout(searchDebounce);
      if (q.length < 2) {
        if (resultsEl) {
          resultsEl.innerHTML = "";
          resultsEl.classList.add("hidden");
        }
        hintEl?.classList.remove("hidden");
        return;
      }
      searchDebounce = setTimeout(() => runMovieSearch(q), 320);
    });

    resultsEl?.addEventListener("click", e => {
      const btn = e.target.closest(".backlog-result-item");
      if (!btn || btn.disabled) return;
      const sess = getCurrentSession();
      if (!sess || !sess.username) {
        document.getElementById("modal-profile-auth")?.classList.remove("hidden");
        toast("Entre na sua conta para sugerir filmes no Backlog.");
        return;
      }
      const tmdbId = btn.dataset.tmdb || "";
      selectedCandidate = {
        tmdbId,
        imdbId: "",
        title: btn.dataset.title || "",
        rawTitle: btn.dataset.rawTitle || btn.dataset.title || "",
        originalTitle: btn.dataset.origTitle || btn.dataset.title || "",
        year: btn.dataset.year || "",
        poster: btn.dataset.poster || "assets/icon.jpg",
        overview: searchOverviewCache.get(tmdbId) || ""
      };
      const posterEl = document.getElementById("confirm-movie-poster");
      if (posterEl) posterEl.src = selectedCandidate.poster || "assets/icon.jpg";
      const titleEl = document.getElementById("confirm-movie-title");
      if (titleEl) titleEl.textContent = selectedCandidate.title;
      const origDiff = norm(selectedCandidate.title) !== norm(selectedCandidate.originalTitle);
      const yearEl = document.getElementById("confirm-movie-year");
      if (yearEl) {
        yearEl.textContent =
          `${selectedCandidate.year || "Ano não informado"}${origDiff ? ` • ${selectedCandidate.originalTitle}` : ""}`;
      }
      const idEl = document.getElementById("confirm-movie-id");
      if (idEl) idEl.textContent = tmdbId ? `TMDB #${tmdbId}` : "—";
      const lbEl = document.getElementById("confirm-letterboxd-link");
      if (lbEl) {
        lbEl.href = tmdbId
          ? `https://letterboxd.com/tmdb/${encodeURIComponent(tmdbId)}/`
          : LETTERBOXD_LIST_URL;
      }
      if (tmdbId) {
        const expectedTmdb = tmdbId;
        fetchTmdbMovieDetails(tmdbId).then(details => {
          if (!details || !selectedCandidate || selectedCandidate.tmdbId !== expectedTmdb) return;
          if (details.imdbId) {
            selectedCandidate.imdbId = details.imdbId;
            if (idEl) idEl.textContent = details.imdbId;
            if (lbEl) lbEl.href = `https://letterboxd.com/imdb/${encodeURIComponent(details.imdbId)}/`;
          }
          if (details.overview && !selectedCandidate.overview) {
            selectedCandidate.overview = details.overview;
          }
        });
      }
      const noteEl = document.getElementById("confirm-movie-note");
      if (noteEl) noteEl.value = "";
      document.getElementById("modal-confirm-backlog")?.classList.remove("hidden");
    });

    document.getElementById("btn-confirm-send-backlog")?.addEventListener("click", submitSuggestion);

    document.getElementById("backlog-list")?.addEventListener("click", e => {
      const approveBtn = e.target.closest("[data-approve]");
      if (approveBtn) {
        approveSuggestion(approveBtn.getAttribute("data-approve"), approveBtn);
        return;
      }
      const removeBtn = e.target.closest("[data-remove]");
      if (removeBtn) {
        const id = removeBtn.getAttribute("data-remove");
        const movie = cloudPendingMovies.find(m => String(m.id) === String(id));
        if (!movie) return;
        denyingMovieId = movie.id;
        const posterEl = document.getElementById("deny-movie-poster");
        if (posterEl) posterEl.src = movie.poster || "assets/icon.jpg";
        const titleEl = document.getElementById("deny-movie-title");
        if (titleEl) titleEl.textContent = movie.title;
        const subEl = document.getElementById("deny-movie-sub");
        if (subEl) subEl.textContent = `${movie.year || "—"} • sugerido por ${movie.suggestedBy || "Alguém"}`;
        const hintNotify = document.getElementById("deny-notify-hint");
        if (hintNotify) {
          hintNotify.textContent = `Uma notificação será enviada para ${movie.suggestedBy || "quem sugeriu"} com o motivo.`;
        }
        const reasonEl = document.getElementById("deny-movie-reason");
        if (reasonEl) reasonEl.value = "";
        document.getElementById("modal-deny-backlog")?.classList.remove("hidden");
        setTimeout(() => reasonEl?.focus(), 60);
      }
    });

    document.getElementById("btn-confirm-deny-backlog")?.addEventListener("click", denySuggestion);
    document.getElementById("btn-export-csv")?.addEventListener("click", exportPendingCsv);

    document.getElementById("btn-nav-backlog-badge")?.addEventListener("click", () => {
      if (typeof switchMainTab === "function") {
        switchMainTab("backlog");
      }
      requestAnimationFrame(() => {
        document.getElementById("backlog-admin-queue-card")?.scrollIntoView({
          behavior: "smooth",
          block: "start"
        });
      });
    });
  }

  function init() {
    bindBacklogEvents();
    renderAll();
    refreshFromCloud(true);
  }

  function onEnterView() {
    renderAll();
    refreshFromCloud(true);
  }

  function onAuthChange() {
    renderAll();
    refreshFromCloud(true);
  }

  window.OvavatBacklog = {
    init,
    onEnterView,
    onAuthChange,
    refreshFromCloud
  };
})();
