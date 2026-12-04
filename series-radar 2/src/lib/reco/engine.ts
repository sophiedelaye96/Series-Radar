import type { ShowData } from "../sources/types";
import { GENRE_LABEL, countryLabel, langLabel } from "../taxonomy";
import { addScaled, buildIdf, dot, normalize, tasteGenres, vectorize, type FeatureKind, type Token, type Vec } from "./features";

/**
 * Moteur de recommandation SERIES RADAR — filtrage par contenu, explicable.
 *
 * 1. Chaque série devient un vecteur de jetons pondérés (TF-IDF) : genres fins, traits d'ambiance/rythme/narration,
 *    thèmes, créateurs, distribution, langue, pays, diffuseur, époque.
 * 2. Le profil de l'utilisateur = somme pondérée des vecteurs des séries qu'il a notées / aimées / rejetées,
 *    + ses préférences déclarées. On garde un profil positif et un profil négatif séparés.
 * 3. Score = proximité au profil positif − proximité au profil négatif, ajusté par la qualité et la disponibilité.
 * 4. La sélection finale applique un re-classement MMR (pertinence vs diversité) et réserve des places
 *    à des « pas de côté » pour sortir des habitudes.
 * Chaque interaction (note, « Pas intéressé », genre bloqué…) modifie immédiatement les profils.
 */

export type UserShowSignal = { showId: number; status: string; rating: number | null; favorite: boolean };
export type FeedbackSignal = { showId: number; action: string; genreId?: number | null };
export type UserPrefs = {
  genres: string[];
  blockedGenres: string[];
  languages: string[];
  countries: string[];
  people: { id: number; name: string; role?: string }[];
  platforms: number[];
};
export type EngineInput = {
  shows: ShowData[]; // corpus : séries de l'utilisateur + candidats
  userShows: UserShowSignal[];
  feedback: FeedbackSignal[];
  prefs: UserPrefs;
  region: string;
};

export type Reason = { kind: FeatureKind | "similar" | "platform" | "quality" | "gem" | "discovery" | "pref"; text: string };
export type Scored = {
  show: ShowData;
  score: number; // 0..99
  raw: number;
  reasons: Reason[];
  headline: string;
  onMyPlatforms: boolean;
  platformNames: string[];
  discovery?: boolean;
  gem?: boolean;
  inWatchlist?: boolean;
};

export function signalOf(us: UserShowSignal): number {
  let s: number;
  if (us.rating != null) s = (us.rating - 5.5) / 4.5;
  else if (us.status === "loved") s = 1;
  else if (us.status === "watching") s = 0.5;
  else if (us.status === "watched") s = 0.3;
  else if (us.status === "want") s = 0.25;
  else if (us.status === "abandoned") s = -0.7;
  else s = 0;
  if (us.status === "abandoned" && us.rating != null) s = Math.min(s, -0.3);
  if (us.favorite || us.status === "loved") s = Math.max(s, 0.85) + 0.15;
  return Math.max(-1, Math.min(1.15, s));
}

const FEEDBACK_SIGNAL: Record<string, number> = { interested: 0.35, not_interested: -0.45, seen: 0.1 };

export function subscribedProviders(show: ShowData, region: string) {
  const r = show.providers[region];
  if (!r) return [];
  return [...r.flatrate, ...r.ads, ...r.free];
}

export class Engine {
  private idf: Map<string, number>;
  private vecs = new Map<number, { vec: Vec; tokens: Map<string, Token> }>();
  private pos: Vec = new Map();
  private neg: Vec = new Map();
  private posRaw: Vec = new Map();
  private loved: { show: ShowData; vec: Vec; weight: number }[] = [];
  readonly excluded = new Set<number>();
  readonly watchlist = new Set<number>();
  readonly topGenres: string[] = [];
  private blocked: Set<string>;
  private byId: Map<number, ShowData>;
  readonly profileStrength: number;
  private reference = 0.3;

  constructor(private input: EngineInput) {
    this.byId = new Map(input.shows.map((s) => [s.id, s]));
    this.idf = buildIdf(input.shows);
    this.blocked = new Set(input.prefs.blockedGenres);
    for (const s of input.shows) this.vecs.set(s.id, vectorize(s, this.idf));

    const genreScore = new Map<string, number>();
    let strength = 0;

    for (const us of input.userShows) {
      if (us.status !== "want") this.excluded.add(us.showId);
      else this.watchlist.add(us.showId);
      const v = this.vecs.get(us.showId);
      const show = this.byId.get(us.showId);
      if (!v || !show) continue;
      const sig = signalOf(us);
      strength += Math.abs(sig);
      if (sig > 0) {
        addScaled(this.posRaw, v.vec, sig);
        if (sig >= 0.5) this.loved.push({ show, vec: v.vec, weight: sig });
        for (const g of tasteGenres(show)) genreScore.set(g, (genreScore.get(g) ?? 0) + sig);
      } else if (sig < 0) addScaled(this.neg, v.vec, -sig);
    }
    const userShowIds = new Set(input.userShows.map((u) => u.showId));
    for (const fb of input.feedback) {
      if (fb.action === "not_interested" || fb.action === "seen") this.excluded.add(fb.showId);
      if (userShowIds.has(fb.showId)) continue; // la note prime sur le feedback
      const v = this.vecs.get(fb.showId);
      const sig = FEEDBACK_SIGNAL[fb.action] ?? 0;
      if (!v || !sig) continue;
      strength += Math.abs(sig) * 0.5;
      if (sig > 0) addScaled(this.posRaw, v.vec, sig);
      else addScaled(this.neg, v.vec, -sig);
    }

    // Préférences déclarées (poids calibrés pour équivaloir à ~1/3 d'une série aimée chacune)
    const p = input.prefs;
    for (const g of p.genres) {
      this.posRaw.set(`tg:${g}`, (this.posRaw.get(`tg:${g}`) ?? 0) + 0.35);
      genreScore.set(g, (genreScore.get(g) ?? 0) + 0.8);
    }
    for (const person of p.people) this.posRaw.set(`p:${person.id}`, (this.posRaw.get(`p:${person.id}`) ?? 0) + 0.45);
    for (const l of p.languages) this.posRaw.set(`l:${l}`, (this.posRaw.get(`l:${l}`) ?? 0) + 0.22);
    for (const c of p.countries) this.posRaw.set(`o:${c}`, (this.posRaw.get(`o:${c}`) ?? 0) + 0.18);
    for (const g of p.blockedGenres) this.neg.set(`tg:${g}`, (this.neg.get(`tg:${g}`) ?? 0) + 1);

    this.pos = normalize(this.posRaw);
    // Référence de calibrage : proximité moyenne entre le profil et les séries adorées elles-mêmes.
    // Une série aussi proche du profil que tes favorites ≈ 90 %.
    const refs = this.loved.map((l) => dot(this.pos, l.vec));
    this.reference = refs.length ? Math.max(0.12, refs.reduce((a, b) => a + b, 0) / refs.length) : 0.3;
    this.neg = normalize(this.neg);
    this.topGenres = [...genreScore.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([g]) => g);
    this.profileStrength = strength + p.genres.length * 0.3 + p.people.length * 0.3;
  }

  /** Ce que le moteur a compris : les dimensions les plus fortes du profil positif. */
  profileSummary(perKind = 6) {
    const labels = new Map<string, Token>();
    for (const { tokens } of this.vecs.values()) for (const [k, t] of tokens) if (!labels.has(k)) labels.set(k, t);
    const out: Partial<Record<FeatureKind, { label: string; weight: number }[]>> = {};
    const sorted = [...this.pos.entries()].sort((a, b) => b[1] - a[1]);
    for (const [key, weight] of sorted) {
      const t = labels.get(key);
      const kind: FeatureKind | undefined = t?.kind ?? (key.startsWith("tg:") ? "genre" : undefined);
      if (!kind) continue;
      const label = t?.label ?? GENRE_LABEL[key.slice(3)] ?? key;
      const list = (out[kind] ??= []);
      if (list.length < perKind) list.push({ label, weight });
    }
    return out;
  }

  isBlocked(s: ShowData) {
    return tasteGenres(s).some((g) => this.blocked.has(g));
  }

  vectorOf(id: number) {
    return this.vecs.get(id)?.vec;
  }

  similarity(a: number, b: number) {
    const va = this.vecs.get(a)?.vec;
    const vb = this.vecs.get(b)?.vec;
    return va && vb ? dot(va, vb) : 0;
  }

  score(show: ShowData): Scored {
    const v = this.vecs.get(show.id) ?? vectorize(show, this.idf);
    const affinity = dot(this.pos, v.vec);
    const aversion = this.neg.size ? dot(this.neg, v.vec) : 0;
    let raw = affinity - 0.55 * aversion;

    const reasons: Reason[] = [];
    const providers = subscribedProviders(show, this.input.region);
    const mine = providers.filter((pr) => this.input.prefs.platforms.includes(pr.id));
    const onMyPlatforms = mine.length > 0;

    // Qualité perçue (si l'échantillon de votes est significatif)
    if (show.voteAverage != null && (show.voteCount ?? 0) >= 20) raw += (show.voteAverage - 7) * 0.025;
    // Disponibilité sur les plateformes de l'utilisateur
    if (this.input.prefs.platforms.length) raw += onMyPlatforms ? 0.035 : -0.03;

    const score = Math.max(1, Math.min(99, Math.round(99 * Math.tanh((1.55 * Math.max(0, raw)) / this.reference))));

    // ── Explication ────────────────────────────────────────────────
    const contrib = new Map<FeatureKind, { label: string; c: number; key: string }[]>();
    for (const [key, x] of v.vec) {
      const pw = this.pos.get(key);
      if (!pw) continue;
      const t = v.tokens.get(key)!;
      const list = contrib.get(t.kind) ?? [];
      list.push({ label: t.label, c: pw * x, key });
      contrib.set(t.kind, list);
    }
    const top = (k: FeatureKind, n: number, min = 0.004) =>
      (contrib.get(k) ?? [])
        .filter((x) => x.c >= min)
        .sort((a, b) => b.c - a.c)
        .slice(0, n);

    const nearest = this.loved
      .filter((l) => l.show.id !== show.id)
      .map((l) => ({ show: l.show, sim: dot(l.vec, v.vec) * l.weight }))
      .filter((x) => x.sim > 0.12)
      .sort((a, b) => b.sim - a.sim)
      .slice(0, 2);
    if (nearest.length) reasons.push({ kind: "similar", text: `Dans la lignée ${joinFr(nearest.map((n) => deFr(n.show.name)))}` });

    const traits = top("trait", 4);
    if (traits.length) reasons.push({ kind: "trait", text: `Même ADN : ${joinFr(traits.map((t) => t.label))}` });

    const people = [...top("creator", 2), ...top("cast", 2)];
    for (const person of people.slice(0, 2)) {
      const id = Number(person.key.slice(2));
      const fromLoved = this.loved.find((l) => l.show.id !== show.id && (l.show.creators.some((c) => c.id === id) || l.show.cast.slice(0, 6).some((c) => c.id === id)));
      const declared = this.input.prefs.people.some((pp) => pp.id === id);
      const isCreator = show.creators.some((c) => c.id === id);
      const creatorThere = fromLoved?.show.creators.some((c) => c.id === id);
      if (fromLoved)
        reasons.push({
          kind: isCreator ? "creator" : "cast",
          text: `${isCreator ? "Créée par" : "Avec"} ${person.label}, ${creatorThere ? `déjà derrière ${fromLoved.show.name}` : `déjà à l'affiche ${deFr(fromLoved.show.name)}`}`,
        });
      else if (declared) reasons.push({ kind: "pref", text: `${isCreator ? "Créée par" : "Avec"} ${person.label}, que tu suis` });
    }

    const themes = top("theme", 3);
    if (themes.length) reasons.push({ kind: "theme", text: `Thèmes qui te parlent : ${joinFr(themes.map((t) => t.label))}` });

    const genres = top("genre", 3).filter((g) => this.topGenres.includes(g.key.slice(3)) || this.input.prefs.genres.includes(g.key.slice(3)));
    if (genres.length) reasons.push({ kind: "genre", text: `Dans tes genres de prédilection : ${joinFr(genres.map((g) => g.label.toLowerCase()))}` });

    const lang = show.languages.find((l) => this.input.prefs.languages.includes(l));
    const country = show.countries.find((c) => this.input.prefs.countries.includes(c));
    if (country) reasons.push({ kind: "country", text: `Production ${countryLabel(country)}, une origine que tu apprécies` });
    else if (lang && lang !== "en" && lang !== "fr") reasons.push({ kind: "language", text: `En ${langLabel(lang).toLowerCase()}, une langue que tu as cochée` });

    if (onMyPlatforms) reasons.push({ kind: "platform", text: `Incluse dans ton abonnement ${joinFr(mine.map((m) => m.name))}` });
    if (show.voteAverage != null && (show.voteCount ?? 0) >= 20 && show.voteAverage >= 7.8)
      reasons.push({ kind: "quality", text: `Très bien notée : ${show.voteAverage.toFixed(1).replace(".", ",")}/10` });

    const headline =
      reasons.find((r) => r.kind === "similar")?.text ??
      reasons.find((r) => r.kind === "trait")?.text ??
      reasons.find((r) => r.kind === "creator" || r.kind === "cast" || r.kind === "pref")?.text ??
      reasons[0]?.text ??
      "Proposée pour élargir ton profil";

    return {
      show,
      score,
      raw,
      reasons,
      headline,
      onMyPlatforms,
      platformNames: providers.map((p) => p.name),
      inWatchlist: this.watchlist.has(show.id),
    };
  }

  /** Classement de candidats avec diversification (MMR) et éventuels « pas de côté ». */
  rank(candidates: ShowData[], opts: { limit: number; lambda?: number; discoveryEvery?: number; includeWatchlist?: boolean; minScore?: number } = { limit: 20 }): Scored[] {
    const lambda = opts.lambda ?? 0.78;
    const pool = candidates
      .filter((s) => !this.excluded.has(s.id) && !this.isBlocked(s) && (opts.includeWatchlist || !this.watchlist.has(s.id)))
      .map((s) => this.score(s))
      .filter((x) => x.score >= (opts.minScore ?? 0))
      .sort((a, b) => b.raw - a.raw);

    const picked: Scored[] = [];
    const remaining = pool.slice(0, 200);
    const discoveryEvery = opts.discoveryEvery ?? 0;
    const discoveries = discoveryEvery ? this.discoveries(pool) : [];

    while (picked.length < opts.limit && (remaining.length || discoveries.length)) {
      if (discoveryEvery && picked.length > 0 && (picked.length + 1) % discoveryEvery === 0 && discoveries.length) {
        const d = discoveries.shift()!;
        const i = remaining.findIndex((r) => r.show.id === d.show.id);
        if (i >= 0) remaining.splice(i, 1);
        if (!picked.some((p) => p.show.id === d.show.id)) picked.push(d);
        continue;
      }
      if (!remaining.length) break;
      let best = 0;
      let bestVal = -Infinity;
      for (let i = 0; i < Math.min(remaining.length, 60); i++) {
        const c = remaining[i];
        const maxSim = picked.length ? Math.max(...picked.map((p) => this.similarity(p.show.id, c.show.id))) : 0;
        const val = lambda * c.raw - (1 - lambda) * maxSim;
        if (val > bestVal) {
          bestVal = val;
          best = i;
        }
      }
      const [c] = remaining.splice(best, 1);
      const di = discoveries.findIndex((d) => d.show.id === c.show.id);
      if (di >= 0) discoveries.splice(di, 1);
      picked.push(c);
    }
    return picked;
  }

  /** « Pas de côté » : séries bien notées, hors des genres dominants, mais partageant un trait ou un thème. */
  private discoveries(pool: Scored[]): Scored[] {
    const top = new Set(this.topGenres.slice(0, 2));
    return pool
      .filter((s) => {
        const g = tasteGenres(s.show);
        const outside = g.length > 0 && !g.some((x) => top.has(x));
        const quality = (s.show.voteAverage ?? 0) >= 7.3 || (s.show.voteCount ?? 0) === 0;
        const bridge = s.reasons.some((r) => r.kind === "trait" || r.kind === "theme" || r.kind === "creator" || r.kind === "cast");
        return outside && quality && bridge && s.score >= 25;
      })
      .slice(0, 6)
      .map((s) => {
        const bridge = s.reasons.find((r) => r.kind === "trait" || r.kind === "theme" || r.kind === "creator" || r.kind === "cast");
        const g = tasteGenres(s.show).map((x) => GENRE_LABEL[x]?.toLowerCase()).filter(Boolean).slice(0, 2);
        const headline = `Un pas de côté vers ${joinFr(g)}, ${bridge ? lowerFirst(bridge.text) : "pour élargir tes horizons"}`;
        return { ...s, discovery: true, headline, reasons: [{ kind: "discovery" as const, text: headline }, ...s.reasons] };
      });
  }
}

export function isHiddenGem(s: ShowData) {
  const votes = s.voteCount ?? 0;
  return votes >= 10 && votes <= 650 && (s.voteAverage ?? 0) >= 7.2;
}

export function joinFr(items: string[]) {
  const list = items.filter(Boolean);
  if (list.length <= 1) return list[0] ?? "";
  return `${list.slice(0, -1).join(", ")} et ${list[list.length - 1]}`;
}
/** « de » + titre, avec contraction française : de Les Heures → des Heures, de Le Cartographe → du Cartographe. */
export function deFr(title: string) {
  if (/^Les\s/.test(title)) return `des ${title.slice(4)}`;
  if (/^Le\s/.test(title)) return `du ${title.slice(3)}`;
  if (/^[AÀÂEÉÈÊIÎOÔUY]/i.test(title)) return `d'${title}`;
  return `de ${title}`;
}
const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
