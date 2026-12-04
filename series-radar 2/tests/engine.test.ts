import { test } from "node:test";
import assert from "node:assert/strict";
import { demoSource } from "../src/lib/sources/demo";
import { Engine, signalOf } from "../src/lib/reco/engine";
import { deriveGenres } from "../src/lib/taxonomy";
import { detectEvents } from "../src/lib/radar/scan";

const prefs = { genres: [], blockedGenres: [], languages: [], countries: [], people: [], platforms: [] };

async function corpus() {
  const all = await demoSource.candidatePool("BE", {});
  return Promise.all(all.map((s) => demoSource.getShow(s.id, "BE"))).then((l) => l.filter((x) => !!x));
}
const byName = (shows: Awaited<ReturnType<typeof corpus>>, n: string) => shows.find((s) => s.name === n)!;

test("genres fins dérivés des mots-clés", () => {
  assert.deepEqual(deriveGenres([10765], ["time travel"]).sort(), ["sf"]);
  assert.ok(deriveGenres([18], ["cia", "double agent"]).includes("espionnage"));
  assert.deepEqual(deriveGenres([10765], []).sort(), ["fantasy", "sf"]);
});

test("signaux : notes et statuts", () => {
  assert.equal(signalOf({ showId: 1, status: "watched", rating: 10, favorite: false }), 1);
  assert.ok(signalOf({ showId: 1, status: "watched", rating: 2, favorite: false }) < -0.5);
  assert.ok(signalOf({ showId: 1, status: "abandoned", rating: null, favorite: false }) < 0);
});

test("un fan de thrillers nordiques sombres reçoit des séries proches, pas des comédies", async () => {
  const shows = await corpus();
  const liked = ["Les Heures Mortes", "Le Cartographe", "Mécanique Céleste"].map((n) => byName(shows, n));
  const engine = new Engine({
    shows,
    userShows: liked.map((s) => ({ showId: s.id, status: "loved", rating: 9, favorite: true })),
    feedback: [],
    prefs,
    region: "BE",
  });
  const ranked = engine.rank(shows, { limit: 6 });
  const names = ranked.map((r) => r.show.name);
  assert.ok(!names.some((n) => liked.some((l) => l.name === n)), "les séries déjà vues sont exclues");
  const brume = engine.score(byName(shows, "Brume Noire"));
  const rom = engine.score(byName(shows, "Nuit Blanche à Séoul"));
  assert.ok(brume.score > rom.score + 20, `Brume Noire ${brume.score} vs romcom ${rom.score}`);
  assert.ok(brume.reasons.length > 0 && brume.headline.length > 0);
  console.log("Top :", ranked.map((r) => `${r.show.name} ${r.score}%`).join(" | "));
  console.log("Explication Brume Noire :", brume.reasons.map((r) => r.text).join(" / "));
});

test("« Pas intéressé » exclut et « genre bloqué » filtre", async () => {
  const shows = await corpus();
  const target = byName(shows, "Sous la Glace");
  const engine = new Engine({
    shows,
    userShows: [{ showId: byName(shows, "Les Heures Mortes").id, status: "loved", rating: 10, favorite: true }],
    feedback: [{ showId: target.id, action: "not_interested" }],
    prefs: { ...prefs, blockedGenres: ["horreur"] },
    region: "BE",
  });
  const ids = engine.rank(shows, { limit: 30 }).map((r) => r.show.id);
  assert.ok(!ids.includes(target.id));
  assert.ok(!ids.includes(byName(shows, "Brume Noire").id) || !engine.isBlocked(byName(shows, "Brume Noire")));
});

test("la diversification évite une liste monotone et insère des pas de côté", async () => {
  const shows = await corpus();
  const engine = new Engine({
    shows,
    userShows: ["Code Ardoise", "Protocole Zéro"].map((n) => ({ showId: byName(shows, n).id, status: "loved", rating: 9, favorite: true })),
    feedback: [],
    prefs,
    region: "BE",
  });
  const ranked = engine.rank(shows, { limit: 10, discoveryEvery: 5 });
  assert.ok(ranked.some((r) => r.discovery), "au moins une découverte");
});

test("détection d'événements : date reportée et nouvelle plateforme", async () => {
  const shows = await corpus();
  const base = byName(shows, "Signal Faible");
  const prev = { ...base, nextEpisode: { ...base.nextEpisode!, date: "2026-01-01" }, providers: { BE: { ...base.providers.BE, flatrate: [] } } };
  const evs = detectEvents(prev, base, ["BE"]).map((e) => e.type);
  assert.ok(evs.includes("date_changed"));
  assert.ok(evs.includes("availability"));
  assert.ok(evs.includes("season_announced"));
});
