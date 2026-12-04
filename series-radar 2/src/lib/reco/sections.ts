import { ensureShows, loadKnownShows } from "../shows";
import type { ShowData } from "../sources";
import { loadUserContext, type UserContext } from "../user";
import { Engine, isHiddenGem, signalOf, type Scored } from "./engine";

export const todayISO = () => new Date().toISOString().slice(0, 10);
export const addDaysISO = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);

export async function buildEngine(userId: string): Promise<{ engine: Engine; ctx: UserContext; corpus: ShowData[] }> {
  const ctx = await loadUserContext(userId);
  let corpus = await loadKnownShows();
  const known = new Set(corpus.map((s) => s.id));
  const missing = ctx.userShows.map((u) => u.showId).filter((id) => !known.has(id));
  if (missing.length) corpus = corpus.concat(await ensureShows(missing, { region: ctx.region }));
  const engine = new Engine({ shows: corpus, userShows: ctx.userShows, feedback: ctx.feedback, prefs: ctx.prefs, region: ctx.region });
  return { engine, ctx, corpus };
}

export type SeasonItem = Scored & { seasonLabel: string; dateLabel: string | null; confirmed: boolean; isOut: boolean };

export type Dashboard = {
  hero: Scored | null;
  radar: Scored[];
  upcoming: Scored[];
  forYou: Scored[];
  seasons: SeasonItem[];
  gems: Scored[];
  profileStrength: number;
  corpusSize: number;
};

export async function buildDashboard(userId: string): Promise<Dashboard> {
  const { engine, ctx, corpus } = await buildEngine(userId);
  const today = todayISO();
  const radarFrom = addDaysISO(-21);
  const upcomingTo = addDaysISO(180);

  const released = corpus.filter((s) => s.firstAirDate && s.firstAirDate <= today);
  const fresh = released.filter((s) => s.firstAirDate! >= radarFrom);
  const future = corpus.filter((s) => (s.firstAirDate && s.firstAirDate > today && s.firstAirDate <= upcomingTo) || (!s.firstAirDate && (s.status === "In Production" || s.status === "Planned")));

  const radar = engine.rank(fresh, { limit: 10, includeWatchlist: true, minScore: 30, lambda: 0.9 });
  const used = new Set(radar.map((r) => r.show.id));
  const upcoming = engine.rank(future, { limit: 12, includeWatchlist: true, minScore: 25, lambda: 0.9 });
  // Les pépites passent avant « Vous pourriez aimer » pour ne pas être absorbées par cette rangée
  const gems = engine
    .rank(released.filter((s) => isHiddenGem(s) && !used.has(s.id)), { limit: 12, minScore: 40 })
    .map((g) => ({ ...g, gem: true }));
  gems.forEach((g) => used.add(g.show.id));
  const forYou = engine.rank(released.filter((s) => !used.has(s.id)), { limit: 18, discoveryEvery: 5 });

  // Nouvelles saisons des séries suivies / appréciées
  const seasons: SeasonItem[] = [];
  const recentFrom = addDaysISO(-60);
  for (const us of ctx.userShows) {
    if (signalOf(us) < 0.2 && us.status !== "watching") continue;
    const show = corpus.find((s) => s.id === us.showId);
    if (!show) continue;
    const next = show.nextEpisode;
    const scored = engine.score(show);
    if (next && next.season > 1 && next.episode === 1 && (!next.date || next.date > today)) {
      seasons.push({ ...scored, seasonLabel: `Saison ${next.season}`, dateLabel: next.date, confirmed: !!next.date, isOut: false });
    } else if ((show.seasons ?? 0) > 1 && show.lastSeasonAirDate && show.lastSeasonAirDate >= recentFrom) {
      seasons.push({ ...scored, seasonLabel: `Saison ${show.seasons}`, dateLabel: show.lastSeasonAirDate, confirmed: true, isOut: true });
    }
  }
  seasons.sort((a, b) => Number(b.isOut) - Number(a.isOut) || (a.dateLabel ?? "9999").localeCompare(b.dateLabel ?? "9999"));

  // Mise en avant : la meilleure sortie récente, sauf si une série disponible correspond nettement mieux
  const bestAvailable = [forYou[0], gems[0]].filter(Boolean).sort((a, b) => b!.score - a!.score)[0] ?? null;
  const hero = radar[0] && (!bestAvailable || radar[0].score >= bestAvailable.score - 10) ? radar[0] : (bestAvailable ?? radar[0] ?? null);
  return { hero, radar, upcoming, forYou, seasons, gems, profileStrength: engine.profileStrength, corpusSize: corpus.length };
}
