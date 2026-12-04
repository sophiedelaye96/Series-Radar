/**
 * Contrat commun à toutes les sources de données audiovisuelles.
 * Pour ajouter une source (ex. une API de disponibilité streaming dédiée),
 * implémenter cette interface et l'enregistrer dans sources/index.ts.
 */

export type Named = { id: number; name: string };
export type Person = { id: number; name: string; profilePath?: string | null; character?: string | null; knownFor?: string | null };
export type Network = { id: number; name: string; logoPath?: string | null };
export type Provider = { id: number; name: string; logoPath?: string | null };

export type RegionProviders = {
  link?: string | null; // page de disponibilité (TMDB / JustWatch)
  flatrate: Provider[]; // inclus dans l'abonnement
  ads: Provider[]; // gratuit avec publicité
  free: Provider[];
  rent: Provider[];
  buy: Provider[];
};

export type SeasonInfo = {
  number: number;
  name: string;
  episodes: number;
  airDate: string | null;
  posterPath: string | null;
  overview?: string | null;
};

export type ShowData = {
  id: number;
  source: "tmdb" | "demo";
  name: string;
  originalName?: string | null;
  overview?: string | null;
  tagline?: string | null;
  posterPath?: string | null;
  backdropPath?: string | null;
  firstAirDate: string | null; // YYYY-MM-DD, null = non confirmée
  lastAirDate: string | null;
  nextEpisode?: { date: string | null; season: number; episode: number } | null;
  lastSeasonAirDate?: string | null;
  status?: string | null;
  inProduction?: boolean;
  seasons?: number | null;
  episodes?: number | null;
  voteAverage?: number | null;
  voteCount?: number | null;
  popularity?: number | null;
  imdbId?: string | null;
  homepage?: string | null;
  trailerKey?: string | null;
  genres: Named[];
  keywords: Named[];
  cast: Person[];
  creators: Person[];
  countries: string[];
  languages: string[];
  networks: Network[];
  seasonList: SeasonInfo[];
  providers: Record<string, RegionProviders>;
  similarIds: number[];
  aiTags?: string[];
};

export type ShowSummary = {
  id: number;
  name: string;
  originalName?: string | null;
  posterPath?: string | null;
  firstAirDate: string | null;
  overview?: string | null;
  popularity?: number | null;
};

export interface DataSource {
  readonly id: "tmdb" | "demo";
  readonly label: string;
  searchShows(query: string): Promise<ShowSummary[]>;
  getShow(id: number, region: string): Promise<ShowData | null>;
  searchPeople(query: string): Promise<Person[]>;
  listProviders(region: string): Promise<Provider[]>;
  /** Séries récemment sorties ou à venir (premières diffusions). */
  premieres(region: string, fromISO: string, toISO: string): Promise<ShowSummary[]>;
  /** Séries ayant des épisodes diffusés dans la fenêtre (détection des nouvelles saisons). */
  airing(region: string, fromISO: string, toISO: string): Promise<ShowSummary[]>;
  /** Large vivier de candidats (populaires, bien notées, peu connues…). */
  candidatePool(region: string, opts: { languages?: string[]; genreIds?: number[] }): Promise<ShowSummary[]>;
  /** Séries liées (recommandations + similaires de la source). */
  related(id: number): Promise<number[]>;
}
