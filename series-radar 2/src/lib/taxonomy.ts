/**
 * Taxonomie de goûts propre à SERIES RADAR.
 * Les genres TMDB sont trop grossiers (« Sci-Fi & Fantasy », « War & Politics », pas de « Thriller »).
 * On dérive donc des genres plus fins à partir des genres source ET des mots-clés thématiques.
 */

export type TasteGenre = {
  slug: string;
  label: string;
  tmdb: number[]; // genres TMDB qui l'impliquent
  ambiguous?: boolean; // genre TMDB partagé : n'implique ce genre que si un mot-clé confirme, ou si aucun voisin ne matche
  kw?: RegExp; // mots-clés (anglais, TMDB) qui l'impliquent
};

export const TASTE_GENRES: TasteGenre[] = [
  { slug: "thriller", label: "Thriller", tmdb: [], kw: /thriller|suspense|conspiracy|paranoia|cat and mouse|hostage/i },
  { slug: "policier", label: "Policier", tmdb: [80], kw: /police|detective|investigation|serial killer|murder|homicide|cop|heist/i },
  { slug: "drame", label: "Drame", tmdb: [18] },
  { slug: "sf", label: "Science-fiction", tmdb: [10765], ambiguous: true, kw: /science fiction|sci-fi|dystop|time travel|space|alien|artificial intelligence|cyberpunk|robot|parallel (world|universe)|post-apocalyptic/i },
  { slug: "fantasy", label: "Fantasy", tmdb: [10765], ambiguous: true, kw: /fantasy|magic|dragon|sword and sorcery|mythology|witch|wizard|fairy tale|elves/i },
  { slug: "historique", label: "Historique", tmdb: [], kw: /historical|period drama|period piece|\b1[5-9]th century|medieval|victorian|world war|based on true story|biography|ancient rome|viking|royalty|monarchy/i },
  { slug: "comedie", label: "Comédie", tmdb: [35] },
  { slug: "horreur", label: "Horreur", tmdb: [], kw: /horror|supernatural|haunted|zombie|vampire|ghost|slasher|demon|possession|creature/i },
  { slug: "politique", label: "Politique", tmdb: [10768], ambiguous: true, kw: /politic|government|election|president|prime minister|senator|parliament|white house|power struggle/i },
  { slug: "espionnage", label: "Espionnage", tmdb: [], kw: /\bspy\b|espionage|secret agent|\bcia\b|mi6|kgb|undercover|intelligence agency|double agent|mossad/i },
  { slug: "guerre", label: "Guerre", tmdb: [10768], ambiguous: true, kw: /\bwar\b|military|soldier|battle|army/i },
  { slug: "mystere", label: "Mystère", tmdb: [9648], kw: /mystery|whodunit|secret|disappearance|missing person/i },
  { slug: "action", label: "Action & aventure", tmdb: [10759] },
  { slug: "romance", label: "Romance", tmdb: [], kw: /romance|love triangle|romantic|forbidden love/i },
  { slug: "animation", label: "Animation", tmdb: [16] },
  { slug: "documentaire", label: "Documentaire", tmdb: [99] },
  { slug: "famille", label: "Famille", tmdb: [10751, 10762] },
  { slug: "western", label: "Western", tmdb: [37], kw: /western|cowboy|frontier/i },
  { slug: "realite", label: "Téléréalité", tmdb: [10764] },
];

export const GENRE_LABEL = Object.fromEntries(TASTE_GENRES.map((g) => [g.slug, g.label]));

export function deriveGenres(tmdbGenreIds: number[], keywordNames: string[]): string[] {
  const kw = keywordNames.join(" | ");
  const out = new Set<string>();
  const ambiguous = new Map<number, TasteGenre[]>();
  for (const g of TASTE_GENRES) {
    const byTmdb = g.tmdb.filter((id) => tmdbGenreIds.includes(id));
    if (g.kw?.test(kw)) out.add(g.slug); // un mot-clé suffit à confirmer un genre fin
    else if (byTmdb.length && !g.ambiguous) out.add(g.slug);
    if (g.ambiguous) for (const id of byTmdb) ambiguous.set(id, [...(ambiguous.get(id) ?? []), g]);
  }
  // Genre TMDB ambigu (ex. « Sci-Fi & Fantasy ») sans mot-clé discriminant : on garde toutes les lectures
  for (const group of ambiguous.values()) {
    if (!group.some((g) => out.has(g.slug))) group.forEach((g) => out.add(g.slug));
  }
  return [...out];
}

export const LANGUAGES: { code: string; label: string }[] = [
  { code: "fr", label: "Français" },
  { code: "en", label: "Anglais" },
  { code: "es", label: "Espagnol" },
  { code: "de", label: "Allemand" },
  { code: "it", label: "Italien" },
  { code: "nl", label: "Néerlandais" },
  { code: "da", label: "Danois" },
  { code: "sv", label: "Suédois" },
  { code: "no", label: "Norvégien" },
  { code: "ko", label: "Coréen" },
  { code: "ja", label: "Japonais" },
  { code: "he", label: "Hébreu" },
  { code: "tr", label: "Turc" },
  { code: "pt", label: "Portugais" },
  { code: "pl", label: "Polonais" },
  { code: "hi", label: "Hindi" },
];

export const COUNTRIES: { code: string; label: string }[] = [
  { code: "FR", label: "France" },
  { code: "BE", label: "Belgique" },
  { code: "US", label: "États-Unis" },
  { code: "GB", label: "Royaume-Uni" },
  { code: "ES", label: "Espagne" },
  { code: "DE", label: "Allemagne" },
  { code: "IT", label: "Italie" },
  { code: "DK", label: "Danemark" },
  { code: "SE", label: "Suède" },
  { code: "NO", label: "Norvège" },
  { code: "KR", label: "Corée du Sud" },
  { code: "JP", label: "Japon" },
  { code: "IL", label: "Israël" },
  { code: "CA", label: "Canada" },
  { code: "AU", label: "Australie" },
  { code: "TR", label: "Turquie" },
  { code: "MX", label: "Mexique" },
  { code: "IN", label: "Inde" },
];

export const REGIONS = [
  { code: "BE", label: "Belgique" },
  { code: "FR", label: "France" },
  { code: "CH", label: "Suisse" },
  { code: "CA", label: "Canada" },
  { code: "LU", label: "Luxembourg" },
  { code: "US", label: "États-Unis" },
  { code: "GB", label: "Royaume-Uni" },
];

export const langLabel = (c: string) => LANGUAGES.find((l) => l.code === c)?.label ?? c.toUpperCase();
export const countryLabel = (c: string) => COUNTRIES.find((l) => l.code === c)?.label ?? c;
