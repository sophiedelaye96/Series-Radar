import { and, eq } from "drizzle-orm";
import { db, parseJson, t } from "./db";
import type { ShowRow } from "./schema";
import { getSource, type ShowData } from "./sources";

const d = (x: string | null | undefined) => x || null;
const s = (x: string | null) => x;

export function toRow(data: ShowData): typeof t.shows.$inferInsert {
  return {
    id: data.id,
    source: data.source,
    name: data.name,
    originalName: data.originalName ?? null,
    overview: data.overview ?? null,
    tagline: data.tagline ?? null,
    posterPath: data.posterPath ?? null,
    backdropPath: data.backdropPath ?? null,
    firstAirDate: d(data.firstAirDate),
    lastAirDate: d(data.lastAirDate),
    nextEpisodeDate: d(data.nextEpisode?.date),
    nextSeasonNumber: data.nextEpisode?.season ?? null,
    nextEpisodeNumber: data.nextEpisode?.episode ?? null,
    lastSeasonAirDate: d(data.lastSeasonAirDate),
    status: data.status ?? null,
    inProduction: !!data.inProduction,
    seasons: data.seasons ?? null,
    episodes: data.episodes ?? null,
    voteAverage: data.voteAverage ?? null,
    voteCount: data.voteCount ?? null,
    popularity: data.popularity ?? null,
    imdbId: data.imdbId ?? null,
    homepage: data.homepage ?? null,
    trailerKey: data.trailerKey ?? null,
    genresJson: JSON.stringify(data.genres),
    keywordsJson: JSON.stringify(data.keywords),
    castJson: JSON.stringify(data.cast),
    creatorsJson: JSON.stringify(data.creators),
    countriesJson: JSON.stringify(data.countries),
    languagesJson: JSON.stringify(data.languages),
    networksJson: JSON.stringify(data.networks),
    seasonsJson: JSON.stringify(data.seasonList),
    providersJson: JSON.stringify(data.providers),
    similarIdsJson: JSON.stringify(data.similarIds),
    ...(data.aiTags ? { aiTagsJson: JSON.stringify(data.aiTags) } : {}),
    detailsFetched: true,
    fetchedAt: new Date(),
  };
}

export function fromRow(r: ShowRow): ShowData {
  const hasNext = r.nextSeasonNumber != null;
  return {
    id: r.id,
    source: r.source as ShowData["source"],
    name: r.name,
    originalName: r.originalName,
    overview: r.overview,
    tagline: r.tagline,
    posterPath: r.posterPath,
    backdropPath: r.backdropPath,
    firstAirDate: s(r.firstAirDate),
    lastAirDate: s(r.lastAirDate),
    nextEpisode: hasNext ? { date: s(r.nextEpisodeDate), season: r.nextSeasonNumber!, episode: r.nextEpisodeNumber ?? 1 } : null,
    lastSeasonAirDate: s(r.lastSeasonAirDate),
    status: r.status,
    inProduction: r.inProduction,
    seasons: r.seasons,
    episodes: r.episodes,
    voteAverage: r.voteAverage,
    voteCount: r.voteCount,
    popularity: r.popularity,
    imdbId: r.imdbId,
    homepage: r.homepage,
    trailerKey: r.trailerKey,
    genres: parseJson(r.genresJson, []),
    keywords: parseJson(r.keywordsJson, []),
    cast: parseJson(r.castJson, []),
    creators: parseJson(r.creatorsJson, []),
    countries: parseJson(r.countriesJson, []),
    languages: parseJson(r.languagesJson, []),
    networks: parseJson(r.networksJson, []),
    seasonList: parseJson(r.seasonsJson, []),
    providers: parseJson(r.providersJson, {}),
    similarIds: parseJson(r.similarIdsJson, []),
    aiTags: parseJson(r.aiTagsJson, []),
  };
}

export async function saveShow(data: ShowData) {
  const row = toRow(data);
  const { id: _id, ...rest } = row;
  void _id;
  await db.insert(t.shows).values(row).onConflictDoUpdate({ target: t.shows.id, set: rest }).run();
}

const MAX_AGE_H = 24;

/** Récupère une série depuis le cache local, ou depuis la source si absente / périmée. */
export async function getShow(id: number, opts: { maxAgeHours?: number; region?: string } = {}): Promise<ShowData | null> {
  const row = await db.select().from(t.shows).where(eq(t.shows.id, id)).get();
  const maxAge = (opts.maxAgeHours ?? MAX_AGE_H) * 3600e3;
  if (row && row.detailsFetched && Date.now() - row.fetchedAt.getTime() < maxAge) return fromRow(row);
  try {
    const fresh = await getSource().getShow(id, opts.region ?? "BE");
    if (!fresh) return row ? fromRow(row) : null;
    await saveShow(fresh);
    const saved = await db.select().from(t.shows).where(eq(t.shows.id, id)).get();
    return saved ? fromRow(saved) : fresh;
  } catch (e) {
    console.error(`[shows] échec de récupération ${id}`, e);
    return row ? fromRow(row) : null;
  }
}

/** Récupère plusieurs séries en limitant la concurrence. */
export async function ensureShows(ids: number[], opts: { maxAgeHours?: number; region?: string; concurrency?: number; deadline?: number } = {}) {
  const unique = [...new Set(ids)];
  const out: ShowData[] = [];
  const conc = opts.concurrency ?? 6;
  for (let i = 0; i < unique.length; i += conc) {
    if (opts.deadline && Date.now() > opts.deadline) break; // hébergement serverless : on s'arrête avant la limite de temps
    const batch = await Promise.all(unique.slice(i, i + conc).map((id) => getShow(id, opts)));
    for (const s of batch) if (s) out.push(s);
  }
  return out;
}

/** Toutes les séries connues de la source active (vivier de recommandation). */
export async function loadKnownShows(): Promise<ShowData[]> {
  const rows = await db.select().from(t.shows).where(and(eq(t.shows.source, getSource().id), eq(t.shows.detailsFetched, true))).all();
  return rows.map(fromRow);
}
