/** Traduction des mots-clés TMDB les plus fréquents (TMDB les fournit en anglais). Repli : terme d'origine. */
const FR: Record<string, string> = {
  "small town": "petite ville", detective: "enquêteur", "murder investigation": "enquête criminelle", murder: "meurtre", "serial killer": "tueur en série",
  "family secrets": "secrets de famille", "time travel": "voyage dans le temps", "artificial intelligence": "intelligence artificielle", dystopia: "dystopie",
  "space station": "station spatiale", isolation: "isolement", spy: "espion", espionage: "espionnage", "cold war": "guerre froide", "double agent": "agent double",
  conspiracy: "complot", "period drama": "drame d'époque", "19th century": "XIXe siècle", "18th century": "XVIIIe siècle", "world war ii": "Seconde Guerre mondiale",
  supernatural: "surnaturel", disappearance: "disparition", politics: "politique", "prime minister": "Premier ministre", government: "gouvernement", satire: "satire",
  heist: "casse", "bank robbery": "braquage", inheritance: "héritage", "cold case": "affaire non résolue", undercover: "infiltration", terrorism: "terrorisme",
  "intelligence agency": "services de renseignement", dragon: "dragons", kingdom: "royaume", magic: "magie", dreams: "rêves", fantasy: "fantasy", war: "guerre",
  whodunit: "whodunit", hotel: "hôtel", police: "police", procedural: "procédural", "forbidden love": "amour interdit", romance: "romance", revenge: "vengeance",
  frontier: "frontière", "post-apocalyptic future": "monde post-apocalyptique", "post-apocalyptic": "post-apocalyptique", survival: "survie", climate: "climat",
  "drug trafficking": "trafic de drogue", "based on true story": "histoire vraie", biography: "biographie", "dark comedy": "comédie noire", "coming of age": "passage à l'âge adulte",
  "high school": "lycée", lawyer: "avocat", "courtroom drama": "drame judiciaire", corruption: "corruption", mafia: "mafia", "organized crime": "crime organisé",
  dysfunctional: "dysfonctionnel", "dysfunctional family": "famille dysfonctionnelle", grief: "deuil", "mental illness": "maladie mentale", hospital: "hôpital",
  "alternate history": "uchronie", "parallel world": "monde parallèle", "alien invasion": "invasion extraterrestre", zombie: "zombies", vampire: "vampires", ghost: "fantômes",
  "psychological thriller": "thriller psychologique", "anthology": "anthologie", "miniseries": "mini-série", "female protagonist": "héroïne", royalty: "royauté",
  monarchy: "monarchie", "historical": "historique", "medieval": "Moyen Âge", berlin: "Berlin", paris: "Paris", "new york city": "New York", london: "Londres",
  cia: "CIA", mossad: "Mossad", "secret agent": "agent secret", "workplace comedy": "comédie de bureau", office: "bureau", "romantic comedy": "comédie romantique",
  "radio station": "station de radio", aliens: "extraterrestres", absurd: "absurde", "1920s": "années 1920", renaissance: "Renaissance", archives: "archives",
  fjord: "fjord", arctic: "Arctique", iceland: "Islande", outback: "outback", western: "western", "fashion house": "maison de couture",
};

export const keywordFr = (name: string) => FR[name.toLowerCase()] ?? name;
