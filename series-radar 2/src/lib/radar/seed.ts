import { db, t } from "../db";
import { ensureShows } from "../shows";
import { getSource } from "../sources";
import { signalOf } from "../reco/engine";
import { loadUserContext } from "../user";

/**
 * Constitution du vivier de candidats, découpée en petites étapes.
 * Sur un hébergement serverless (Netlify), une requête ne peut durer que quelques secondes :
 * l'app enchaîne donc les étapes depuis le navigateur, chacune dans sa propre requête courte.
 * La surveillance planifiée (GitHub Actions) complète ensuite le vivier en continu.
 */
export const SEED_STEPS = 4;

const iso = (days: number) => new Date(Date.now() + days * 864e5).toISOString().slice(0, 10);

export async function seedStep(userId: string, step: number, maxMs = 6000) {
  const deadline = Date.now() + maxMs;
  const source = getSource();
  const ctx = await loadUserContext(userId);

  if (source.id === "demo") {
    if (step > 0) return 0;
    const all = await source.candidatePool(ctx.region, {});
    return (await ensureShows(all.map((s) => s.id), { region: ctx.region })).length;
  }

  let ids: number[] = [];
  if (step === 0) {
    // Séries liées à celles que la personne a aimées : les candidats les plus pertinents
    const loved = ctx.userShows.filter((s) => signalOf(s) >= 0.5).slice(0, 8);
    const related = await Promise.all(loved.map((l) => source.related(l.showId).catch(() => [] as number[])));
    for (let i = 0; i < 12; i++) for (const list of related) if (list[i] != null) ids.push(list[i]);
  } else if (step === 1) {
    // Sorties récentes et à venir (radar du jour, bientôt disponibles)
    ids = (await source.premieres(ctx.region, iso(-21), iso(120)).catch(() => [])).map((s) => s.id);
  } else if (step === 2) {
    // Séries très bien notées, populaires ou confidentielles, sur les plateformes du pays
    ids = (await source.candidatePool(ctx.region, { languages: ctx.prefs.languages }).catch(() => [])).map((s) => s.id);
  } else if (step === 3) {
    // Retours de saison des séries suivies
    ids = ctx.userShows.filter((s) => s.status !== "abandoned").map((s) => s.showId);
  } else return 0;

  // Ne télécharger que ce qui n'est pas déjà en base
  const known = new Set(ids.length ? (await db.select({ id: t.shows.id }).from(t.shows).all()).map((r) => r.id) : []);
  const toFetch = [...new Set(ids)].filter((id) => step === 3 || !known.has(id)).slice(0, 40);
  if (!toFetch.length || Date.now() > deadline) return 0;
  return (await ensureShows(toFetch, { region: ctx.region, maxAgeHours: 24 * 7, concurrency: 8, deadline: deadline - 800 })).length;
}
