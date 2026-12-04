import { tagShows } from "../ai/claude";
import { and, desc, eq, inArray, ne } from "drizzle-orm";
import { db, parseJson, t } from "../db";
import { isAiEnabled } from "../env";
import { formatDate } from "../format";
import { deliverImmediate } from "../notify/dispatch";
import { Engine, joinFr, signalOf, subscribedProviders } from "../reco/engine";
import { addDaysISO, todayISO } from "../reco/sections";
import { ensureShows, fromRow, loadKnownShows, saveShow } from "../shows";
import { getSource, type ShowData } from "../sources";
import { loadUserContext } from "../user";

/**
 * Surveillance automatique des sorties.
 * Lancé par le worker (npm run worker) ou par un cron HTTP (/api/cron/scan).
 *
 * 1. Interroge la source (premières, épisodes à l'antenne, séries suivies)
 * 2. Compare avec le cache local pour détecter : nouvelles séries annoncées, premières,
 *    nouvelles saisons, saisons annoncées, dates reportées, arrivées sur une plateforme
 * 3. Enrichit le vivier de candidats (+ traits IA si activée)
 * 4. Calcule la compatibilité de chaque événement pour chaque utilisateur et crée les notifications
 */

type EventType = "new_show" | "premiere" | "new_season" | "season_announced" | "date_changed" | "availability";
type Detected = { type: EventType; key: string; showId: number; payload: Record<string, unknown>; confirmed: boolean };

export function detectEvents(prev: ShowData | null, cur: ShowData, regions: string[]): Detected[] {
  const out: Detected[] = [];
  const today = todayISO();
  const recent = addDaysISO(-30);
  const id = cur.id;

  // Nouvelle série annoncée, pas encore sortie (la clé unique garantit un seul événement par série)
  const announced = cur.firstAirDate ? cur.firstAirDate > today : ["Planned", "In Production", "Pilot"].includes(cur.status ?? "");
  if (announced && cur.status !== "Ended" && cur.status !== "Canceled") {
    out.push({ type: "new_show", key: `new_show:${id}`, showId: id, payload: { date: cur.firstAirDate }, confirmed: !!cur.firstAirDate });
  }
  // Première diffusion récente
  if (cur.firstAirDate && cur.firstAirDate <= today && cur.firstAirDate >= recent) {
    out.push({ type: "premiere", key: `premiere:${id}`, showId: id, payload: { date: cur.firstAirDate }, confirmed: true });
  }
  // Saison annoncée / programmée
  const next = cur.nextEpisode;
  if (next && next.season > 1 && next.episode === 1 && (!next.date || next.date > today)) {
    out.push({ type: "season_announced", key: `season_announced:${id}:${next.season}`, showId: id, payload: { season: next.season, date: next.date }, confirmed: !!next.date });
  }
  // Nouvelle saison sortie
  if ((cur.seasons ?? 0) > 1 && cur.lastSeasonAirDate && cur.lastSeasonAirDate <= today && cur.lastSeasonAirDate >= addDaysISO(-21)) {
    out.push({ type: "new_season", key: `new_season:${id}:${cur.seasons}`, showId: id, payload: { season: cur.seasons, date: cur.lastSeasonAirDate }, confirmed: true });
  }
  // Date modifiée / reportée
  const pn = prev?.nextEpisode;
  if (pn && next && pn.season === next.season && pn.episode === next.episode && pn.date !== next.date) {
    out.push({
      type: "date_changed",
      key: `date_changed:${id}:${next.season}:${next.episode}:${next.date ?? "tbd"}`,
      showId: id,
      payload: { season: next.season, from: pn.date, to: next.date },
      confirmed: !!next.date,
    });
  } else if (prev && !prev.nextEpisode && prev.firstAirDate !== cur.firstAirDate && cur.firstAirDate && cur.firstAirDate > today) {
    out.push({ type: "date_changed", key: `date_changed:${id}:1:1:${cur.firstAirDate}`, showId: id, payload: { season: 1, from: prev.firstAirDate, to: cur.firstAirDate }, confirmed: true });
  }
  // Arrivée sur une plateforme (abonnement / gratuit)
  if (prev) {
    for (const region of regions) {
      const before = new Set(subscribedProviders(prev, region).map((p) => p.id));
      for (const p of subscribedProviders(cur, region)) {
        if (!before.has(p.id)) {
          out.push({ type: "availability", key: `availability:${id}:${region}:${p.id}`, showId: id, payload: { region, providerId: p.id, provider: p.name }, confirmed: true });
        }
      }
    }
  }
  return out;
}

export async function runScan(opts: { log?: (m: string) => void; maxMs?: number } = {}) {
  const deadline = opts.maxMs ? Date.now() + opts.maxMs : Infinity;
  const late = () => Date.now() > deadline;
  const log = opts.log ?? ((m: string) => console.log(`[scan] ${m}`));
  const run = await db.insert(t.jobRuns).values({ job: "scan" }).returning().get();
  const source = getSource();
  const today = todayISO();
  const stats = { checked: 0, events: 0, candidates: 0, tagged: 0, notifications: 0, delivered: 0, partial: 0 };

  try {
    const users = await db.select({ id: t.users.id, region: t.users.region }).from(t.users).all();
    const regions = [...new Set(users.map((u) => u.region))];
    if (!regions.length) regions.push("BE");

    // 1. Séries à surveiller
    const watchIds = new Set<number>();
    for (const region of regions) {
      const [prem, air] = await Promise.all([
        source.premieres(region, addDaysISO(-30), addDaysISO(180)),
        source.airing(region, addDaysISO(-14), addDaysISO(90)),
      ]);
      prem.forEach((s) => watchIds.add(s.id));
      air.forEach((s) => watchIds.add(s.id));
    }
    const tracked = await db.select({ showId: t.userShows.showId }).from(t.userShows).where(ne(t.userShows.status, "abandoned")).all();
    tracked.forEach((t) => watchIds.add(t.showId));
    log(`${watchIds.size} séries à vérifier (${regions.join(", ")})`);

    // 2. Rafraîchissement + détection d'événements
    const detected: Detected[] = [];
    const ids = [...watchIds];
    for (let i = 0; i < ids.length; i += 8) {
      if (late()) break;
      await Promise.all(
        ids.slice(i, i + 8).map(async (id) => {
          const prevRow = await db.select().from(t.shows).where(eq(t.shows.id, id)).get();
          const prev = prevRow?.detailsFetched ? fromRow(prevRow) : null;
          const cur = await source.getShow(id, regions[0]).catch((e) => (console.error(e), null));
          if (!cur) return;
          if (prev?.aiTags?.length && !cur.aiTags?.length) cur.aiTags = prev.aiTags;
          await saveShow(cur);
          stats.checked++;
          detected.push(...detectEvents(prev, cur, regions));
        }),
      );
    }
    const newEvents = [];
    for (const ev of detected) {
      const created = await db
        .insert(t.radarEvents)
        .values({ showId: ev.showId, type: ev.type, key: ev.key, payloadJson: JSON.stringify(ev.payload), confirmed: ev.confirmed })
        .onConflictDoNothing()
        .returning()
        .get();
      if (created) newEvents.push(created);
    }
    stats.events = newEvents.length;
    log(`${newEvents.length} nouveaux événements`);

    // 3. Vivier de candidats (séries liées aux favoris + listes de découverte)
    const known = new Set((await db.select({ id: t.shows.id }).from(t.shows).where(eq(t.shows.detailsFetched, true)).all()).map((s) => s.id));
    const want = new Set<number>();
    for (const u of users) {
      if (late()) break;
      const ctx = await loadUserContext(u.id);
      const loved = ctx.userShows.filter((s) => signalOf(s) >= 0.5).slice(0, 15);
      for (const l of loved) (await source.related(l.showId).catch(() => [])).slice(0, 12).forEach((id) => want.add(id));
      const pool = await source.candidatePool(u.region, { languages: ctx.prefs.languages }).catch(() => []);
      pool.forEach((s) => want.add(s.id));
    }
    const toFetch = [...want].filter((id) => !known.has(id)).slice(0, 250);
    stats.candidates = late() ? 0 : (await ensureShows(toFetch, { maxAgeHours: 24 * 7, deadline: Number.isFinite(deadline) ? deadline : undefined })).length;
    log(`${stats.candidates} nouveaux candidats`);

    // 4. Traits qualitatifs IA pour les séries non encore étiquetées
    if (isAiEnabled() && !late()) {
      const untagged = (
        await db
          .select()
          .from(t.shows)
          .where(and(eq(t.shows.aiTagsJson, "[]"), eq(t.shows.detailsFetched, true), eq(t.shows.source, source.id)))
          .orderBy(desc(t.shows.popularity))
          .limit(120)
          .all()
      ).map(fromRow);
      for (let i = 0; i < untagged.length; i += 10) {
        if (late()) break;
        const batch = untagged.slice(i, i + 10);
        const tags = await tagShows(batch).catch((e) => (console.error("[ai]", e), {} as Record<number, string[]>));
        for (const [id, traits] of Object.entries(tags)) {
          if (traits.length) {
            await db.update(t.shows).set({ aiTagsJson: JSON.stringify(traits) }).where(eq(t.shows.id, Number(id))).run();
            stats.tagged++;
          }
        }
      }
      log(`${stats.tagged} séries étiquetées par l'IA`);
    }

    // 5. Notifications personnalisées
    if (newEvents.length) stats.notifications = await notifyUsers(newEvents.map((e) => e.id));
    stats.delivered = await deliverImmediate();
    stats.partial = late() ? 1 : 0;

    await db.update(t.jobRuns).set({ finishedAt: new Date(), ok: true, summary: JSON.stringify(stats) }).where(eq(t.jobRuns.id, run.id)).run();
    log(`terminé ${JSON.stringify(stats)} (${today})`);
    return stats;
  } catch (e) {
    await db.update(t.jobRuns).set({ finishedAt: new Date(), ok: false, summary: String(e) }).where(eq(t.jobRuns.id, run.id)).run();
    throw e;
  }
}

/** Calcule, pour chaque utilisateur, si un événement mérite une notification. */
export async function notifyUsers(eventIds: string[]) {
  const events = await db.select().from(t.radarEvents).where(inArray(t.radarEvents.id, eventIds)).all();
  if (!events.length) return 0;
  const users = await db.select({ id: t.users.id }).from(t.users).all();
  const corpus = await loadKnownShows();
  let created = 0;

  for (const u of users) {
    const ctx = await loadUserContext(u.id);
    if (!ctx.onboarded) continue;
    const engine = new Engine({ shows: corpus, userShows: ctx.userShows, feedback: ctx.feedback, prefs: ctx.prefs, region: ctx.region });
    const platforms = ctx.notif.platforms.length ? ctx.notif.platforms : ctx.prefs.platforms;
    const mine = new Map(ctx.userShows.map((s) => [s.showId, s]));

    for (const ev of events) {
      const show = corpus.find((s) => s.id === ev.showId);
      if (!show || engine.isBlocked(show)) continue;
      const payload = parseJson<Record<string, unknown>>(ev.payloadJson, {});
      const followed = mine.get(show.id);
      const followedLiked = followed && (signalOf(followed) >= 0.2 || followed.status === "watching");
      const s = engine.score(show);

      // Règles d'éligibilité
      if (ev.type === "new_season" || ev.type === "season_announced" || ev.type === "date_changed") {
        if (!followedLiked && !(ev.type === "date_changed" && engine.watchlist.has(show.id))) continue;
        if (!ctx.notif.newSeasons) continue;
      } else {
        if (engine.excluded.has(show.id) && !engine.watchlist.has(show.id)) continue;
        if (s.score < ctx.notif.threshold) continue;
        if (ev.type === "new_show" && !ctx.notif.upcoming) continue;
      }
      if (ev.type === "availability" && payload.region !== ctx.region) continue;
      if (platforms.length && (ev.type === "premiere" || ev.type === "availability" || ev.type === "new_season")) {
        const avail = subscribedProviders(show, ctx.region).filter((p) => platforms.includes(p.id));
        if (!avail.length) continue;
      }

      const { title, body } = composeMessage(ev.type, show, payload, s.score, s.headline, followed?.rating ?? null, ctx.region, platforms);
      const res = await db.insert(t.notifications).values({ userId: u.id, showId: show.id, eventId: ev.id, title, body, score: s.score }).onConflictDoNothing().run();
      created += res.rowsAffected;
    }
  }
  return created;
}

function composeMessage(
  type: string,
  show: ShowData,
  p: Record<string, unknown>,
  score: number,
  headline: string,
  myRating: number | null,
  region: string,
  platforms: number[],
) {
  const providers = subscribedProviders(show, region);
  const preferred = providers.filter((x) => platforms.includes(x.id));
  const where = (preferred.length ? preferred : providers).map((x) => x.name);
  const on = where.length ? ` sur ${joinFr(where.slice(0, 2))}` : "";
  const t = `« ${show.name} »`;
  const compat = `Compatibilité avec tes goûts : ${score} %.`;
  switch (type) {
    case "premiere":
      return { title: `${t} vient de sortir${on}`, body: `${compat} ${headline}.` };
    case "new_show":
      return {
        title: `Nouvelle série annoncée : ${t}`,
        body: `${p.date ? `Sortie prévue le ${formatDate(p.date as string)}` : "Date de sortie non confirmée"}${show.networks[0] ? ` (${show.networks[0].name})` : ""}. ${compat}`,
      };
    case "new_season":
      return { title: `La saison ${p.season} de ${t} est disponible${on}`, body: myRating ? `Tu avais donné ${myRating}/10 à cette série.` : `Une série que tu suis revient. ${headline}.` };
    case "season_announced":
      return { title: `Saison ${p.season} de ${t} annoncée`, body: p.date ? `Premier épisode prévu le ${formatDate(p.date as string)}.` : "Date de diffusion non confirmée pour l'instant." };
    case "date_changed":
      return {
        title: `${t} : la date a changé`,
        body: p.to
          ? `Saison ${p.season} : désormais le ${formatDate(p.to as string)}${p.from ? ` (au lieu du ${formatDate(p.from as string)})` : ""}.`
          : `Saison ${p.season} : la date précédemment annoncée n'est plus confirmée.`,
      };
    case "availability":
      return { title: `${t} arrive sur ${p.provider}`, body: `${compat} ${headline}.` };
    default:
      return { title: t, body: compat };
  }
}
