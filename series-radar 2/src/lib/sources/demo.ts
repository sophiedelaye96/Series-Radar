import type { DataSource, Person, Provider, RegionProviders, SeasonInfo, ShowData, ShowSummary } from "./types";

/**
 * SOURCE DE DÉMONSTRATION — TOUTES LES SÉRIES CI-DESSOUS SONT FICTIVES.
 * Elle n'est utilisée que lorsqu'aucune clé TMDB n'est configurée, et l'interface
 * affiche alors un bandeau « Mode démo » ainsi qu'un badge sur chaque fiche.
 * Les identifiants sont négatifs pour ne jamais entrer en collision avec TMDB.
 * Les dates sont relatives au jour courant pour que le radar ait toujours de l'activité.
 */

export const DEMO_PROVIDERS: Provider[] = [
  { id: 8, name: "Netflix" },
  { id: 119, name: "Amazon Prime Video" },
  { id: 337, name: "Disney+" },
  { id: 350, name: "Apple TV+" },
  { id: 1899, name: "Max" },
  { id: 531, name: "Paramount+" },
  { id: 381, name: "Canal+" },
];

const byId = (id: number) => DEMO_PROVIDERS.find((p) => p.id === id)!;
const P = { netflix: byId(8), amazon: byId(119), disney: byId(337), apple: byId(350), max: byId(1899), paramount: byId(531), canal: byId(381) };

// Genres TMDB (identifiants réels de la taxonomie, seules les séries sont fictives)
const G = {
  action: { id: 10759, name: "Action & Adventure" },
  anim: { id: 16, name: "Animation" },
  comedy: { id: 35, name: "Comédie" },
  crime: { id: 80, name: "Crime" },
  drama: { id: 18, name: "Drame" },
  family: { id: 10751, name: "Familial" },
  mystery: { id: 9648, name: "Mystère" },
  scifi: { id: 10765, name: "Science-Fiction & Fantastique" },
  war: { id: 10768, name: "War & Politics" },
  western: { id: 37, name: "Western" },
};

let kwId = -1000;
const kwIds = new Map<string, number>();
const kw = (...names: string[]) => names.map((name) => ({ id: kwIds.get(name) ?? (kwIds.set(name, kwId--), kwIds.get(name)!), name }));

const people: Person[] = [
  "Inès Valcourt", "Tomas Brandt", "Mira Okonkwo", "Jules Ferrand", "Hana Seo", "Arvid Lund", "Clara Bellini", "Noah Whitlock",
  "Selma Haddad", "Ruben Castell", "Yuki Morimoto", "Elena Duarte", "Bastien Royer", "Ingrid Solberg", "Owen Fairley", "Dana Mizrahi",
  "Lucas Marchetti", "Ji-woo Park", "Amara Nwosu", "Felix Gruber", "Rosa Villalobos", "Kai Andersen", "Léa Fontaine", "Marcus Hale",
].map((name, i) => ({ id: -(i + 1), name, profilePath: null }));
const pp = (...idx: number[]) => idx.map((i) => ({ ...people[i] }));

type Spec = {
  name: string;
  genres: (typeof G)[keyof typeof G][];
  keywords: string[];
  tags: string[];
  lang: string;
  country: string;
  provider: Provider;
  premiere: number; // décalage en jours depuis aujourd'hui
  seasons: number;
  epPerSeason: number;
  seasonGap?: number; // jours entre saisons
  vote: number | null;
  votes: number;
  pop: number;
  status: "Returning Series" | "Ended" | "In Production" | "Planned";
  next?: { inDays: number | null; season: number }; // inDays null = saison annoncée, date non confirmée
  latestSeasonAt?: number; // saison la plus récente sortie il y a N jours
  creators: number[];
  cast: number[];
  overview: string;
  hue: number;
};

const SPECS: Spec[] = [
  { name: "Les Heures Mortes", genres: [G.crime, G.drama], keywords: ["detective", "small town", "murder investigation", "family secrets"], tags: ["sombre", "lent", "complexe", "personnages ambigus", "secret de famille", "duo d'enquêteurs"], lang: "fr", country: "FR", provider: P.canal, premiere: -900, seasons: 3, epPerSeason: 8, seasonGap: 440, vote: 7.9, votes: 410, pop: 38, status: "Returning Series", latestSeasonAt: 3, creators: [0], cast: [3, 22, 12], overview: "Dans une ville minière des Ardennes, une enquêtrice revenue au pays rouvre un dossier que tout le monde voulait oublier. Chaque saison exhume une nouvelle couche du passé de la vallée.", hue: 205 },
  { name: "Orbite Basse", genres: [G.scifi, G.drama], keywords: ["space station", "artificial intelligence", "isolation"], tags: ["huis clos", "complexe", "tendue", "technologie", "photographie soignée", "mystère central"], lang: "en", country: "US", provider: P.apple, premiere: -5, seasons: 1, epPerSeason: 10, vote: 7.6, votes: 85, pop: 61, status: "Returning Series", creators: [7], cast: [2, 23, 18], overview: "Six astronautes en mission de maintenance découvrent que l'intelligence artificielle de la station leur cache la véritable raison de leur présence en orbite.", hue: 230 },
  { name: "Le Cartographe", genres: [G.drama, G.war], keywords: ["spy", "cold war", "espionage", "berlin"], tags: ["lent", "atmosphérique", "paranoïa", "guerre froide", "dialogues ciselés", "personnages ambigus"], lang: "da", country: "DK", provider: P.netflix, premiere: -2000, seasons: 2, epPerSeason: 6, seasonGap: 600, vote: 8.1, votes: 120, pop: 9, status: "Ended", creators: [5], cast: [21, 13], overview: "Copenhague, 1961. Un cartographe de l'armée danoise est approché par deux services secrets rivaux qui convoitent la même carte.", hue: 30 },
  { name: "Maison Verlaine", genres: [G.drama], keywords: ["period drama", "19th century", "paris", "fashion house"], tags: ["somptueux", "photographie soignée", "héroïne forte", "pouvoir", "lutte des classes"], lang: "fr", country: "FR", provider: P.amazon, premiere: 20, seasons: 1, epPerSeason: 8, vote: null, votes: 0, pop: 22, status: "Planned", creators: [22], cast: [0, 3, 16], overview: "Paris, 1867. À la mort de son père, une jeune couturière hérite d'une maison de mode en faillite et affronte les grandes familles du Second Empire.", hue: 340 },
  { name: "Signal Faible", genres: [G.crime, G.scifi, G.mystery], keywords: ["time travel", "detective", "cold case", "radio"], tags: ["non linéaire", "haletant", "complexe", "temps", "addictif", "rebondissements"], lang: "ko", country: "KR", provider: P.netflix, premiere: -700, seasons: 2, epPerSeason: 12, seasonGap: 380, vote: 8.4, votes: 960, pop: 74, status: "Returning Series", next: { inDays: 12, season: 3 }, creators: [4], cast: [17, 10], overview: "Un inspecteur de Busan capte, sur une vieille radio, la voix d'un policier disparu vingt ans plus tôt. Ensemble, ils tentent de modifier le cours d'une enquête.", hue: 190 },
  { name: "Brume Noire", genres: [G.mystery, G.drama], keywords: ["supernatural", "small town", "fjord", "disappearance"], tags: ["sombre", "atmosphérique", "oppressante", "paysages marquants", "deuil", "mystère central"], lang: "no", country: "NO", provider: P.max, premiere: -10, seasons: 1, epPerSeason: 6, vote: 7.7, votes: 60, pop: 18, status: "Returning Series", creators: [13], cast: [5, 21], overview: "Chaque automne, une brume épaisse recouvre un village du Vestland. Cette année, quand elle se lève, trois enfants ont disparu.", hue: 160 },
  { name: "Le Cabinet", genres: [G.war, G.comedy], keywords: ["politics", "prime minister", "government", "satire"], tags: ["satirique", "dialogues ciselés", "pouvoir", "humour noir", "chorale"], lang: "en", country: "GB", provider: P.max, premiere: -1500, seasons: 3, epPerSeason: 6, seasonGap: 400, vote: 8.0, votes: 210, pop: 12, status: "Ended", creators: [14], cast: [7, 23], overview: "Les coulisses chaotiques du 10 Downing Street, vues par les conseillers qui écrivent les discours et effacent les catastrophes.", hue: 0 },
  { name: "Ligne de Fuite", genres: [G.action, G.crime], keywords: ["heist", "madrid", "bank robbery", "thriller"], tags: ["haletant", "rebondissements", "addictif", "stylisé", "chorale"], lang: "es", country: "ES", provider: P.netflix, premiere: -400, seasons: 2, epPerSeason: 8, seasonGap: 300, vote: 7.3, votes: 1850, pop: 95, status: "Returning Series", creators: [9], cast: [11, 20], overview: "Une ancienne ingénieure du métro de Madrid réunit une équipe pour braquer le seul train qui ne figure sur aucun plan.", hue: 15 },
  { name: "Les Enfants du Fleuve", genres: [G.drama, G.family], keywords: ["family secrets", "loire", "inheritance"], tags: ["lent", "mélancolique", "famille dysfonctionnelle", "secret de famille", "personnages attachants"], lang: "fr", country: "FR", provider: P.amazon, premiere: -300, seasons: 1, epPerSeason: 6, vote: 7.4, votes: 95, pop: 14, status: "Ended", creators: [12], cast: [22, 3, 0], overview: "Quatre frères et sœurs se retrouvent dans la maison familiale au bord de la Loire pour la vendre. Aucun ne dit toute la vérité sur ce qui s'y est passé.", hue: 100 },
  { name: "Code Ardoise", genres: [G.drama, G.action], keywords: ["cia", "double agent", "espionage", "conspiracy"], tags: ["paranoïa", "complexe", "tendue", "personnages ambigus", "rebondissements"], lang: "en", country: "US", provider: P.apple, premiere: -800, seasons: 2, epPerSeason: 8, seasonGap: 780, vote: 8.2, votes: 1300, pop: 70, status: "Returning Series", latestSeasonAt: 20, creators: [7], cast: [23, 2, 18], overview: "Une analyste de la CIA comprend que la taupe qu'elle traque utilise ses propres rapports pour brouiller les pistes.", hue: 215 },
  { name: "Reines de Pique", genres: [G.drama], keywords: ["renaissance", "royalty", "florence", "historical"], tags: ["somptueux", "pouvoir", "héroïne forte", "photographie soignée", "dialogues ciselés"], lang: "it", country: "IT", provider: P.disney, premiere: -250, seasons: 1, epPerSeason: 8, vote: 7.5, votes: 340, pop: 33, status: "Returning Series", creators: [6], cast: [16, 6], overview: "Florence, 1530. Trois femmes de la cour des Médicis s'allient en secret pour reprendre le pouvoir que leurs maris ont perdu.", hue: 280 },
  { name: "Le Bureau des Rêves", genres: [G.anim, G.scifi], keywords: ["magic", "dreams", "tokyo", "fantasy"], tags: ["onirique", "personnages attachants", "mémoire", "stylisé"], lang: "ja", country: "JP", provider: P.netflix, premiere: -600, seasons: 2, epPerSeason: 12, seasonGap: 330, vote: 8.3, votes: 520, pop: 41, status: "Returning Series", creators: [10], cast: [17], overview: "Dans un Tokyo parallèle, une administration discrète répare les rêves endommagés des habitants. Sa nouvelle recrue n'a jamais rêvé.", hue: 265 },
  { name: "Petites Victoires", genres: [G.comedy], keywords: ["workplace comedy", "brussels", "office"], tags: ["feel-good", "lumineuse", "personnages attachants", "chorale"], lang: "fr", country: "BE", provider: P.amazon, premiere: -100, seasons: 1, epPerSeason: 10, vote: 7.1, votes: 70, pop: 16, status: "Returning Series", creators: [12], cast: [3, 22], overview: "Le quotidien d'une petite agence d'intérim bruxelloise où chaque client est un problème, et chaque problème une victoire possible.", hue: 50 },
  { name: "Dernier Hiver", genres: [G.scifi, G.drama], keywords: ["post-apocalyptic", "survival", "sweden", "climate"], tags: ["contemplatif", "lent", "survie", "paysages marquants", "mélancolique"], lang: "sv", country: "SE", provider: P.paramount, premiere: 45, seasons: 1, epPerSeason: 6, vote: null, votes: 0, pop: 11, status: "Planned", creators: [21], cast: [5, 13], overview: "Après l'effondrement du réseau électrique européen, une famille tente de rejoindre le nord de la Suède avant le premier hiver.", hue: 200 },
  { name: "Vigie", genres: [G.crime, G.drama], keywords: ["terrorism", "intelligence agency", "paris", "thriller"], tags: ["haletant", "réaliste", "tendue", "chorale", "justice"], lang: "fr", country: "FR", provider: P.canal, premiere: -1100, seasons: 2, epPerSeason: 8, seasonGap: 600, vote: 7.8, votes: 640, pop: 27, status: "Returning Series", next: { inDays: null, season: 3 }, creators: [0], cast: [12, 22, 3], overview: "Au cœur de la DGSI, une cellule de veille tente de déjouer des attentats en exploitant des signaux que personne ne voit.", hue: 220 },
  { name: "Les Sept Couronnes", genres: [G.scifi, G.action, G.drama], keywords: ["dragon", "kingdom", "fantasy", "war"], tags: ["somptueux", "pouvoir", "chorale", "personnages ambigus", "complexe"], lang: "en", country: "US", provider: P.max, premiere: -1300, seasons: 2, epPerSeason: 10, seasonGap: 700, vote: 8.0, votes: 3800, pop: 140, status: "Returning Series", next: { inDays: 60, season: 3 }, creators: [14], cast: [7, 18, 23], overview: "Sept royaumes, une seule couronne de fer, et des dragons qui reviennent après mille ans de silence.", hue: 10 },
  { name: "Hôtel Mirage", genres: [G.mystery, G.comedy], keywords: ["whodunit", "hotel", "mexico", "murder"], tags: ["humour noir", "mystère central", "chorale", "stylisé"], lang: "es", country: "MX", provider: P.disney, premiere: -60, seasons: 1, epPerSeason: 8, vote: 7.2, votes: 150, pop: 30, status: "Returning Series", creators: [20], cast: [11, 9], overview: "Un cadavre au bord de la piscine d'un palace d'Acapulco. Douze clients suspects, un concierge qui sait tout.", hue: 175 },
  { name: "Mécanique Céleste", genres: [G.scifi, G.drama, G.mystery], keywords: ["time travel", "1920s", "berlin", "conspiracy"], tags: ["non linéaire", "complexe", "temps", "atmosphérique", "twist final"], lang: "de", country: "DE", provider: P.netflix, premiere: -1800, seasons: 3, epPerSeason: 8, seasonGap: 500, vote: 8.6, votes: 280, pop: 15, status: "Ended", creators: [19], cast: [19, 13], overview: "Berlin, 1927. Un horloger découvre qu'une de ses pendules sonne à des heures qui n'ont pas encore eu lieu.", hue: 45 },
  { name: "Section 9", genres: [G.crime, G.drama], keywords: ["police", "procedural", "chicago"], tags: ["procédural", "duo d'enquêteurs", "réaliste"], lang: "en", country: "US", provider: P.paramount, premiere: -2500, seasons: 6, epPerSeason: 20, seasonGap: 365, vote: 7.0, votes: 4100, pop: 120, status: "Returning Series", latestSeasonAt: 40, creators: [15], cast: [18, 7], overview: "Les affaires quotidiennes d'une brigade criminelle de Chicago, une enquête par épisode.", hue: 0 },
  { name: "Sous la Glace", genres: [G.crime, G.drama], keywords: ["detective", "arctic", "iceland", "murder investigation"], tags: ["sombre", "atmosphérique", "lent", "paysages marquants", "duo d'enquêteurs", "deuil"], lang: "en", country: "GB", provider: P.netflix, premiere: -7, seasons: 1, epPerSeason: 6, vote: 7.8, votes: 45, pop: 26, status: "Returning Series", creators: [13], cast: [5, 21, 13], overview: "Un corps retrouvé dans un glacier en recul. Pour l'inspectrice chargée de l'enquête, le visage ne lui est pas inconnu.", hue: 195 },
  { name: "Le Prix du Silence", genres: [G.drama], keywords: ["forbidden love", "istanbul", "romance"], tags: ["amour impossible", "mélancolique", "rebondissements"], lang: "tr", country: "TR", provider: P.netflix, premiere: -200, seasons: 1, epPerSeason: 10, vote: 6.9, votes: 400, pop: 45, status: "Ended", creators: [8], cast: [8], overview: "À Istanbul, une avocate défend l'homme accusé d'avoir ruiné sa famille, et tombe amoureuse de lui.", hue: 330 },
  { name: "Haute Fréquence", genres: [G.comedy, G.scifi], keywords: ["radio station", "aliens", "absurd"], tags: ["absurde", "feel-good", "personnages attachants"], lang: "en", country: "GB", provider: P.apple, premiere: 8, seasons: 1, epPerSeason: 8, vote: null, votes: 0, pop: 20, status: "Planned", creators: [14], cast: [7, 2], overview: "Une radio locale du Yorkshire reçoit chaque nuit, à 3 h 12, un appel d'auditeur venu d'une autre planète.", hue: 120 },
  { name: "Terre Brûlée", genres: [G.western, G.drama], keywords: ["frontier", "outback", "western", "revenge"], tags: ["contemplatif", "sombre", "rédemption", "paysages marquants", "antihéros"], lang: "en", country: "AU", provider: P.amazon, premiere: -900, seasons: 1, epPerSeason: 6, vote: 7.9, votes: 150, pop: 8, status: "Ended", creators: [15], cast: [23, 18], overview: "Outback australien, 1888. Une veuve traque à travers le désert les hommes qui ont incendié sa ferme.", hue: 25 },
  { name: "L'Archiviste", genres: [G.drama, G.war, G.mystery], keywords: ["world war ii", "spy", "archives", "historical"], tags: ["complexe", "lent", "mémoire", "secret de famille", "atmosphérique"], lang: "fr", country: "FR", provider: P.canal, premiere: 30, seasons: 1, epPerSeason: 6, vote: null, votes: 0, pop: 13, status: "Planned", creators: [0], cast: [12, 0], overview: "Une archiviste des Archives nationales découvre qu'un dossier de résistant de 1943 a été falsifié. Par son propre grand-père.", hue: 40 },
  { name: "Nuit Blanche à Séoul", genres: [G.comedy, G.drama], keywords: ["romance", "seoul", "romantic comedy"], tags: ["feel-good", "lumineuse", "personnages attachants"], lang: "ko", country: "KR", provider: P.netflix, premiere: -40, seasons: 1, epPerSeason: 16, vote: 7.6, votes: 520, pop: 66, status: "Ended", creators: [4], cast: [17, 10], overview: "Un chef insomniaque et une traductrice qui travaille la nuit se croisent chaque soir dans le même restaurant ouvert 24 h/24.", hue: 300 },
  { name: "Protocole Zéro", genres: [G.drama, G.action], keywords: ["mossad", "espionage", "undercover", "middle east"], tags: ["réaliste", "haletant", "tendue", "personnages ambigus", "paranoïa"], lang: "he", country: "IL", provider: P.apple, premiere: -1000, seasons: 2, epPerSeason: 8, seasonGap: 990, vote: 8.1, votes: 390, pop: 28, status: "Returning Series", latestSeasonAt: 12, creators: [15], cast: [15, 8], overview: "Une agente infiltrée depuis six ans reçoit l'ordre d'exfiltrer la cible qu'elle était censée surveiller.", hue: 55 },
  { name: "Les Hautes Terres", genres: [G.drama, G.action], keywords: ["scotland", "18th century", "romance", "historical"], tags: ["somptueux", "amour impossible", "paysages marquants", "héroïne forte"], lang: "en", country: "GB", provider: P.amazon, premiere: -3000, seasons: 6, epPerSeason: 10, seasonGap: 450, vote: 7.9, votes: 2900, pop: 85, status: "Ended", creators: [6], cast: [16, 21], overview: "Une infirmière d'après-guerre est projetée dans l'Écosse jacobite de 1743, au milieu d'une rébellion sur le point d'éclater.", hue: 140 },
  { name: "Zone Grise", genres: [G.crime, G.drama], keywords: ["drug trafficking", "rotterdam", "port", "undercover"], tags: ["réaliste", "sombre", "personnages ambigus", "antihéros", "tendue"], lang: "nl", country: "NL", provider: P.netflix, premiere: -150, seasons: 1, epPerSeason: 8, vote: 7.7, votes: 210, pop: 24, status: "Returning Series", creators: [19], cast: [19, 5], overview: "Au port de Rotterdam, un douanier intègre accepte, une seule fois, de fermer les yeux sur un conteneur.", hue: 85 },
];

const iso = (offsetDays: number) => new Date(Date.now() + offsetDays * 864e5).toISOString().slice(0, 10);

function build(spec: Spec, index: number): ShowData {
  const id = -(index + 1);
  const firstSeasonOffset = spec.premiere;
  const gap = spec.seasonGap ?? 365;
  const seasonList: SeasonInfo[] = Array.from({ length: spec.seasons }, (_, i) => {
    let offset = firstSeasonOffset + i * gap;
    if (i === spec.seasons - 1 && spec.latestSeasonAt !== undefined && spec.seasons > 1) offset = -spec.latestSeasonAt;
    return { number: i + 1, name: `Saison ${i + 1}`, episodes: spec.epPerSeason, airDate: iso(offset), posterPath: null };
  });
  if (spec.next) {
    seasonList.push({ number: spec.next.season, name: `Saison ${spec.next.season}`, episodes: 0, airDate: spec.next.inDays === null ? null : iso(spec.next.inDays), posterPath: null });
  }
  const today = iso(0);
  const aired = seasonList.filter((s) => s.airDate && s.airDate <= today);
  const providers: Record<string, RegionProviders> = {};
  for (const region of ["BE", "FR", "CH", "CA", "LU", "US", "GB"]) {
    providers[region] = { link: null, flatrate: [spec.provider], ads: [], free: [], rent: [], buy: [] };
  }
  return {
    id,
    source: "demo",
    name: spec.name,
    originalName: spec.name,
    overview: spec.overview,
    tagline: null,
    posterPath: `demo:${spec.hue}`,
    backdropPath: `demo:${spec.hue}`,
    firstAirDate: iso(firstSeasonOffset),
    lastAirDate: aired.length ? aired[aired.length - 1].airDate : null,
    nextEpisode: spec.next ? { date: spec.next.inDays === null ? null : iso(spec.next.inDays), season: spec.next.season, episode: 1 } : spec.premiere > 0 ? { date: iso(spec.premiere), season: 1, episode: 1 } : null,
    lastSeasonAirDate: aired.length ? aired[aired.length - 1].airDate : null,
    status: spec.status,
    inProduction: spec.status !== "Ended",
    seasons: aired.length || null,
    episodes: aired.length ? aired.length * spec.epPerSeason : null,
    voteAverage: spec.vote,
    voteCount: spec.votes,
    popularity: spec.pop,
    imdbId: null,
    homepage: null,
    trailerKey: null,
    genres: spec.genres,
    keywords: kw(...spec.keywords),
    cast: pp(...spec.cast).map((p, i) => ({ ...p, character: ["Rôle principal", "Rôle principal", "Second rôle"][i] ?? null })),
    creators: pp(...spec.creators),
    countries: [spec.country],
    languages: [spec.lang],
    networks: [{ id: spec.provider.id, name: spec.provider.name }],
    seasonList,
    providers,
    similarIds: [],
    aiTags: spec.tags,
  };
}

let cache: ShowData[] | null = null;
let cacheDay = "";
function all(): ShowData[] {
  const day = iso(0);
  if (!cache || cacheDay !== day) {
    cache = SPECS.map(build);
    cacheDay = day;
    // séries liées : genres communs
    for (const s of cache) {
      s.similarIds = cache
        .filter((o) => o.id !== s.id && o.genres.some((g) => s.genres.some((h) => h.id === g.id)))
        .map((o) => o.id)
        .slice(0, 8);
    }
  }
  return cache;
}

const toSummary = (s: ShowData): ShowSummary => ({ id: s.id, name: s.name, originalName: s.originalName, posterPath: s.posterPath, firstAirDate: s.firstAirDate, overview: s.overview, popularity: s.popularity });
const norm = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

export const demoSource: DataSource = {
  id: "demo",
  label: "Démo (fictif)",
  async searchShows(query) {
    const q = norm(query.trim());
    return all().filter((s) => !q || norm(s.name).includes(q)).map(toSummary);
  },
  async getShow(id) {
    return all().find((s) => s.id === id) ?? null;
  },
  async searchPeople(query) {
    const q = norm(query.trim());
    return people.filter((p) => norm(p.name).includes(q)).map((p) => ({ ...p, knownFor: "Personnage fictif (démo)" }));
  },
  async listProviders() {
    return DEMO_PROVIDERS;
  },
  async premieres(_r, from, to) {
    return all().filter((s) => s.firstAirDate && s.firstAirDate >= from && s.firstAirDate <= to).map(toSummary);
  },
  async airing(_r, from, to) {
    return all()
      .filter((s) => s.seasonList.some((x) => x.airDate && x.airDate >= from && x.airDate <= to) || (s.nextEpisode?.date && s.nextEpisode.date >= from && s.nextEpisode.date <= to) || (s.nextEpisode && !s.nextEpisode.date))
      .map(toSummary);
  },
  async candidatePool() {
    return all().map(toSummary);
  },
  async related(id) {
    return all().find((s) => s.id === id)?.similarIds ?? [];
  },
};
