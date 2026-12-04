import { ensureShows } from "../shows";
import { getSource } from "../sources";
import { signalOf } from "../reco/engine";
import { loadUserContext } from "../user";

/**
 * Constitue rapidement un premier vivier de candidats pour un utilisateur
 * (après l'onboarding ou une modification importante du profil).
 * La surveillance périodique l'enrichit ensuite en continu.
 */
export async function seedCandidates(userId: string, budget = 90, maxMs = 7000) {
  const deadline = Date.now() + maxMs;
  const source = getSource();
  const ctx = await loadUserContext(userId);
  if (source.id === "demo") {
    const all = await source.candidatePool(ctx.region, {});
    return (await ensureShows(all.map((s) => s.id), { region: ctx.region, deadline: deadline + 20000 })).length;
  }
  const ids = new Set<number>();
  const loved = ctx.userShows.filter((s) => signalOf(s) >= 0.5).slice(0, 10);
  const related = await Promise.all(loved.map((l) => source.related(l.showId).catch(() => [] as number[])));
  // Alterner entre séries aimées pour ne pas tout consacrer à la première
  for (let i = 0; i < 20; i++) for (const list of related) if (list[i] != null) ids.add(list[i]);
  const [pool, premieres] = await Promise.all([
    source.candidatePool(ctx.region, { languages: ctx.prefs.languages }).catch(() => []),
    source.premieres(ctx.region, new Date(Date.now() - 21 * 864e5).toISOString().slice(0, 10), new Date(Date.now() + 120 * 864e5).toISOString().slice(0, 10)).catch(() => []),
  ]);
  premieres.slice(0, 30).forEach((s) => ids.add(s.id));
  pool.slice(0, 60).forEach((s) => ids.add(s.id));
  const list = [...ids].slice(0, budget);
  return (await ensureShows(list, { region: ctx.region, maxAgeHours: 24 * 7, concurrency: 8, deadline })).length;
}
