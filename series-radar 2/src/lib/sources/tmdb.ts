import type { DataSource, Person, Provider, RegionProviders, ShowData, ShowSummary } from "./types";
import { env } from "../env";

/**
 * Source TMDB (The Movie Database) — API v3 authentifiée par jeton v4 (Bearer).
 * Disponibilités streaming : fournies par TMDB en partenariat avec JustWatch
 * (attribution obligatoire, affichée dans l'interface).
 */

const BASE = "https://api.themoviedb.org/3";

// Limiteur de concurrence simple + relance sur 429 / erreurs réseau
let active = 0;
const queue: (() => void)[] = [];
const MAX_CONCURRENT = 8;
async function slot<T>(fn: () => Promise<T>): Promise<T> {
  if (active >= MAX_CONCURRENT) await new Promise<void>((r) => queue.push(r));
  active++;
  try {
    return await fn();
  } finally {
    active--;
    queue.shift()?.();
  }
}

async function tmdb<T>(path: string, params: Record<string, string | number | undefined> = {}, attempt = 0): Promise<T> {
  const url = new URL(BASE + path);
  if (!("language" in params)) url.searchParams.set("language", env.tmdbLanguage);
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== "") url.searchParams.set(k, String(v));
  return slot(async () => {
    let res: Response;
    try {
      res = await fetch(url, {
        headers: { Authorization: `Bearer ${env.tmdbToken}`, Accept: "application/json" },
        cache: "no-store",
      });
    } catch (e) {
      if (attempt < 2) return retryLater(path, params, attempt);
      throw e;
    }
    if (res.status === 429 || res.status >= 500) {
      if (attempt < 3) return retryLater(path, params, attempt, Number(res.headers.get("retry-after")) || undefined);
    }
    if (res.status === 404) throw new NotFound(path);
    if (!res.ok) throw new Error(`TMDB ${res.status} sur ${path}`);
    return (await res.json()) as T;
  });
}
async function retryLater<T>(path: string, params: Record<string, string | number | undefined>, attempt: number, seconds?: number): Promise<T> {
  await new Promise((r) => setTimeout(r, (seconds ?? 2 ** attempt) * 1000));
  return tmdb<T>(path, params, attempt + 1);
}
class NotFound extends Error {}

type TmdbList = { page: number; total_pages: number; results: TmdbSummary[] };
type TmdbSummary = {
  id: number;
  name: string;
  original_name?: string;
  poster_path?: string | null;
  first_air_date?: string;
  overview?: string;
  popularity?: number;
  vote_count?: number;
};
type TmdbProv = { provider_id: number; provider_name: string; logo_path?: string | null };

const summary = (r: TmdbSummary): ShowSummary => ({
  id: r.id,
  name: r.name,
  originalName: r.original_name ?? null,
  posterPath: r.poster_path ?? null,
  firstAirDate: r.first_air_date || null,
  overview: r.overview ?? null,
  popularity: r.popularity ?? null,
});
const prov = (p: TmdbProv): Provider => ({ id: p.provider_id, name: p.provider_name, logoPath: p.logo_path ?? null });

async function pages(path: string, params: Record<string, string | number | undefined>, maxPages: number) {
  const first = await tmdb<TmdbList>(path, { ...params, page: 1 });
  const total = Math.min(first.total_pages || 1, maxPages);
  const rest = await Promise.all(
    Array.from({ length: Math.max(0, total - 1) }, (_, i) => tmdb<TmdbList>(path, { ...params, page: i + 2 }).catch(() => null)),
  );
  return [first, ...rest].flatMap((p) => p?.results ?? []).map(summary);
}

function dedupe(list: ShowSummary[]) {
  const seen = new Set<number>();
  return list.filter((s) => (seen.has(s.id) ? false : (seen.add(s.id), true)));
}

export const tmdbSource: DataSource = {
  id: "tmdb",
  label: "TMDB",

  async searchShows(query) {
    if (!query.trim()) return [];
    const r = await tmdb<TmdbList>("/search/tv", { query, include_adult: "false" });
    return r.results.map(summary);
  },

  async searchPeople(query) {
    if (!query.trim()) return [];
    const r = await tmdb<{ results: { id: number; name: string; profile_path?: string; known_for_department?: string; known_for?: { name?: string; title?: string }[] }[] }>(
      "/search/person",
      { query, include_adult: "false" },
    );
    return r.results.slice(0, 12).map(
      (p): Person => ({
        id: p.id,
        name: p.name,
        profilePath: p.profile_path ?? null,
        knownFor: [p.known_for_department === "Acting" ? "Acteur·rice" : p.known_for_department, p.known_for?.map((k) => k.name || k.title).filter(Boolean).slice(0, 2).join(", ")]
          .filter(Boolean)
          .join(" — "),
      }),
    );
  },

  async listProviders(region) {
    const r = await tmdb<{ results: (TmdbProv & { display_priorities?: Record<string, number> })[] }>("/watch/providers/tv", { watch_region: region });
    return r.results
      .sort((a, b) => (a.display_priorities?.[region] ?? 999) - (b.display_priorities?.[region] ?? 999))
      .map(prov);
  },

  async getShow(id) {
    type Detail = {
      id: number;
      name: string;
      original_name?: string;
      overview?: string;
      tagline?: string;
      poster_path?: string | null;
      backdrop_path?: string | null;
      first_air_date?: string;
      last_air_date?: string;
      next_episode_to_air?: { air_date?: string; season_number: number; episode_number: number } | null;
      status?: string;
      in_production?: boolean;
      number_of_seasons?: number;
      number_of_episodes?: number;
      vote_average?: number;
      vote_count?: number;
      popularity?: number;
      homepage?: string;
      genres?: { id: number; name: string }[];
      created_by?: { id: number; name: string; profile_path?: string | null }[];
      origin_country?: string[];
      original_language?: string;
      networks?: { id: number; name: string; logo_path?: string | null }[];
      seasons?: { season_number: number; name: string; episode_count: number; air_date?: string | null; poster_path?: string | null; overview?: string }[];
      keywords?: { results?: { id: number; name: string }[] };
      aggregate_credits?: { cast?: { id: number; name: string; profile_path?: string | null; total_episode_count?: number; roles?: { character?: string }[] }[]; crew?: { id: number; name: string; profile_path?: string | null; jobs?: { job: string }[] }[] };
      "watch/providers"?: { results?: Record<string, { link?: string; flatrate?: TmdbProv[]; ads?: TmdbProv[]; free?: TmdbProv[]; rent?: TmdbProv[]; buy?: TmdbProv[] }> };
      videos?: { results?: { key: string; site: string; type: string; official?: boolean; iso_639_1?: string }[] };
      external_ids?: { imdb_id?: string | null };
      recommendations?: { results?: { id: number }[] };
      similar?: { results?: { id: number }[] };
    };
    let d: Detail;
    try {
      d = await tmdb<Detail>(`/tv/${id}`, {
        append_to_response: "keywords,aggregate_credits,watch/providers,videos,external_ids,recommendations,similar",
        include_video_language: `${env.tmdbLanguage.slice(0, 2)},en,null`,
      });
    } catch (e) {
      if (e instanceof NotFound) return null;
      throw e;
    }

    // Synopsis : repli en anglais si la langue demandée n'est pas renseignée
    let overview = d.overview || null;
    if (!overview && !env.tmdbLanguage.startsWith("en")) {
      const en = await tmdb<{ overview?: string }>(`/tv/${id}`, { language: "en-US" }).catch(() => null);
      overview = en?.overview || null;
    }

    const providers: Record<string, RegionProviders> = {};
    for (const [reg, p] of Object.entries(d["watch/providers"]?.results ?? {})) {
      providers[reg] = {
        link: p.link ?? null,
        flatrate: (p.flatrate ?? []).map(prov),
        ads: (p.ads ?? []).map(prov),
        free: (p.free ?? []).map(prov),
        rent: (p.rent ?? []).map(prov),
        buy: (p.buy ?? []).map(prov),
      };
    }

    const videos = d.videos?.results ?? [];
    const trailer =
      videos.find((v) => v.site === "YouTube" && v.type === "Trailer" && v.iso_639_1 === env.tmdbLanguage.slice(0, 2)) ??
      videos.find((v) => v.site === "YouTube" && v.type === "Trailer") ??
      videos.find((v) => v.site === "YouTube" && v.type === "Teaser");

    const seasonList = (d.seasons ?? [])
      .filter((s) => s.season_number > 0)
      .map((s) => ({ number: s.season_number, name: s.name, episodes: s.episode_count, airDate: s.air_date || null, posterPath: s.poster_path ?? null, overview: s.overview || null }));
    const today = new Date().toISOString().slice(0, 10);
    const airedSeasons = seasonList.filter((s) => s.airDate && s.airDate <= today);
    const lastSeasonAirDate = airedSeasons.length ? airedSeasons[airedSeasons.length - 1].airDate : null;

    // Créateurs : created_by, complété par les showrunners / scénaristes principaux
    const creators: Person[] = (d.created_by ?? []).map((c) => ({ id: c.id, name: c.name, profilePath: c.profile_path ?? null }));
    for (const c of d.aggregate_credits?.crew ?? []) {
      if (creators.length >= 6) break;
      if (creators.some((x) => x.id === c.id)) continue;
      if (c.jobs?.some((j) => /Showrunner|Creator|Developer/i.test(j.job))) creators.push({ id: c.id, name: c.name, profilePath: c.profile_path ?? null });
    }

    const similarIds = [...(d.recommendations?.results ?? []), ...(d.similar?.results ?? [])].map((r) => r.id);

    return {
      id: d.id,
      source: "tmdb",
      name: d.name,
      originalName: d.original_name ?? null,
      overview,
      tagline: d.tagline || null,
      posterPath: d.poster_path ?? null,
      backdropPath: d.backdrop_path ?? null,
      firstAirDate: d.first_air_date || null,
      lastAirDate: d.last_air_date || null,
      nextEpisode: d.next_episode_to_air
        ? { date: d.next_episode_to_air.air_date || null, season: d.next_episode_to_air.season_number, episode: d.next_episode_to_air.episode_number }
        : null,
      lastSeasonAirDate,
      status: d.status ?? null,
      inProduction: !!d.in_production,
      seasons: d.number_of_seasons ?? null,
      episodes: d.number_of_episodes ?? null,
      voteAverage: d.vote_count ? (d.vote_average ?? null) : null,
      voteCount: d.vote_count ?? null,
      popularity: d.popularity ?? null,
      imdbId: d.external_ids?.imdb_id ?? null,
      homepage: d.homepage || null,
      trailerKey: trailer?.key ?? null,
      genres: d.genres ?? [],
      keywords: d.keywords?.results ?? [],
      cast: (d.aggregate_credits?.cast ?? [])
        .sort((a, b) => (b.total_episode_count ?? 0) - (a.total_episode_count ?? 0))
        .slice(0, 15)
        .map((c) => ({ id: c.id, name: c.name, profilePath: c.profile_path ?? null, character: c.roles?.[0]?.character ?? null })),
      creators,
      countries: d.origin_country ?? [],
      languages: d.original_language ? [d.original_language] : [],
      networks: (d.networks ?? []).map((n) => ({ id: n.id, name: n.name, logoPath: n.logo_path ?? null })),
      seasonList,
      providers,
      similarIds: [...new Set(similarIds)].slice(0, 30),
    } satisfies ShowData;
  },

  async premieres(region, from, to) {
    const base = { "first_air_date.gte": from, "first_air_date.lte": to, sort_by: "popularity.desc", include_null_first_air_dates: "false", watch_region: region };
    // Toutes premières (pas seulement les plus populaires) : plusieurs pages + tri par date
    const [byPop, byDate] = await Promise.all([pages("/discover/tv", base, 6), pages("/discover/tv", { ...base, sort_by: "first_air_date.desc", "vote_count.gte": 0, with_watch_monetization_types: "flatrate|free|ads" }, 4)]);
    return dedupe([...byPop, ...byDate]);
  },

  async airing(region, from, to) {
    const [onAir, discover] = await Promise.all([
      pages("/tv/on_the_air", { timezone: "Europe/Brussels" }, 5),
      pages("/discover/tv", { "air_date.gte": from, "air_date.lte": to, sort_by: "popularity.desc", watch_region: region }, 6),
    ]);
    return dedupe([...onAir, ...discover]);
  },

  async candidatePool(region, opts) {
    const lists = await Promise.all([
      pages("/trending/tv/week", {}, 3),
      pages("/tv/top_rated", {}, 5),
      pages("/discover/tv", { sort_by: "popularity.desc", watch_region: region, with_watch_monetization_types: "flatrate", "vote_count.gte": 50 }, 5),
      // Pépites : bien notées mais peu de votes
      pages("/discover/tv", { sort_by: "vote_average.desc", "vote_count.gte": 25, "vote_count.lte": 600, "vote_average.gte": 7.2, watch_region: region, with_watch_monetization_types: "flatrate" }, 5),
      ...(opts.languages ?? []).slice(0, 4).map((l) => pages("/discover/tv", { with_original_language: l, sort_by: "vote_average.desc", "vote_count.gte": 40 }, 2)),
      ...(opts.genreIds ?? []).slice(0, 5).map((g) => pages("/discover/tv", { with_genres: g, sort_by: "vote_average.desc", "vote_count.gte": 80 }, 2)),
    ]);
    return dedupe(lists.flat());
  },

  async related(id) {
    const [rec, sim] = await Promise.all([
      tmdb<TmdbList>(`/tv/${id}/recommendations`).catch(() => null),
      tmdb<TmdbList>(`/tv/${id}/similar`).catch(() => null),
    ]);
    return [...new Set([...(rec?.results ?? []), ...(sim?.results ?? [])].map((r) => r.id))];
  },
};

export const tmdbImage = (path: string | null | undefined, size: "w92" | "w185" | "w342" | "w500" | "w780" | "w1280" | "original" = "w342") =>
  path ? `https://image.tmdb.org/t/p/${size}${path}` : null;

export type Review = { author: string; rating: number | null; content: string; url: string; date: string };

/** Critiques d'utilisateurs TMDB (contenu tiers, affiché en extrait avec lien vers la source). */
export async function tmdbReviews(id: number): Promise<Review[]> {
  const fetchLang = async (language: string) =>
    tmdb<{ results: { author: string; author_details?: { rating?: number | null }; content: string; url: string; created_at: string }[] }>(`/tv/${id}/reviews`, { language });
  const fr = await fetchLang(env.tmdbLanguage).catch(() => ({ results: [] }));
  const list = fr.results.length ? fr.results : (await fetchLang("en-US").catch(() => ({ results: [] }))).results;
  return list.slice(0, 3).map((r) => ({ author: r.author, rating: r.author_details?.rating ?? null, content: r.content, url: r.url, date: r.created_at.slice(0, 10) }));
}
