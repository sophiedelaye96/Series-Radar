/**
 * Liens vers les plateformes. Les API publiques ne fournissent pas de lien profond fiable vers chaque série :
 * on ouvre donc la recherche de la plateforme sur le titre (libellé honnête : « Chercher sur … »),
 * et la page de disponibilité TMDB/JustWatch quand elle existe.
 */
const SEARCH: Record<number, (q: string) => string> = {
  8: (q) => `https://www.netflix.com/search?q=${q}`,
  1796: (q) => `https://www.netflix.com/search?q=${q}`,
  119: (q) => `https://www.primevideo.com/search/ref=atv_nb_sr?phrase=${q}`,
  9: (q) => `https://www.primevideo.com/search/ref=atv_nb_sr?phrase=${q}`,
  337: (q) => `https://www.disneyplus.com/search?q=${q}`,
  350: (q) => `https://tv.apple.com/search?term=${q}`,
  2: (q) => `https://tv.apple.com/search?term=${q}`,
  1899: (q) => `https://play.max.com/search?q=${q}`,
  384: (q) => `https://play.max.com/search?q=${q}`,
  531: (q) => `https://www.paramountplus.com/search/?q=${q}`,
  381: (q) => `https://www.canalplus.com/recherche/?q=${q}`,
  283: (q) => `https://www.crunchyroll.com/search?q=${q}`,
  234: (q) => `https://www.arte.tv/fr/search/?q=${q}`,
};

export function platformSearchUrl(providerId: number, title: string): string | null {
  const f = SEARCH[providerId];
  return f ? f(encodeURIComponent(title)) : null;
}
