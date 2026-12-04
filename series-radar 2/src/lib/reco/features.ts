import type { ShowData } from "../sources/types";
import { deriveGenres, GENRE_LABEL, countryLabel, langLabel } from "../taxonomy";
import { keywordFr } from "./keywords-fr";

/**
 * Représentation d'une série en « jetons » pondérés.
 * Chaque famille de jetons capture une dimension du goût :
 *  - tg  genres fins dérivés          - t  traits qualitatifs (ambiance, rythme, narration…)
 *  - k   thèmes (mots-clés)           - c  créateurs / showrunners
 *  - a   distribution principale      - l / o  langue et pays de production
 *  - n   diffuseur d'origine          - era  décennie
 */

export type FeatureKind = "genre" | "trait" | "theme" | "creator" | "cast" | "language" | "country" | "network" | "era";
export type Token = { key: string; kind: FeatureKind; label: string; w: number };

export const KIND_WEIGHT: Record<FeatureKind, number> = {
  genre: 1.1,
  trait: 1.35,
  theme: 0.75,
  creator: 1.25,
  cast: 0.55,
  language: 0.45,
  country: 0.4,
  network: 0.25,
  era: 0.2,
};

// Mots-clés trop génériques pour caractériser un goût
const GENERIC_KW = /^(based on (novel or book|comic|manga)|tv series|television|miniseries|woman director|anime|duringcreditsstinger|remake|sequel|spin off|live action)$/i;

export function showTokens(s: ShowData): Token[] {
  const tokens: Token[] = [];
  const push = (key: string, kind: FeatureKind, label: string, factor = 1) => tokens.push({ key, kind, label, w: KIND_WEIGHT[kind] * factor });

  for (const g of tasteGenres(s)) push(`tg:${g}`, "genre", GENRE_LABEL[g] ?? g);
  for (const t of s.aiTags ?? []) push(`t:${t}`, "trait", t);
  for (const k of s.keywords.filter((k) => !GENERIC_KW.test(k.name)).slice(0, 25)) push(`k:${k.id}`, "theme", keywordFr(k.name));
  for (const c of s.creators.slice(0, 5)) push(`p:${c.id}`, "creator", c.name);
  s.cast.slice(0, 6).forEach((a, i) => push(`p:${a.id}`, "cast", a.name, i < 3 ? 1 : 0.6));
  for (const l of s.languages) push(`l:${l}`, "language", langLabel(l));
  for (const o of s.countries.slice(0, 2)) push(`o:${o}`, "country", countryLabel(o));
  for (const n of s.networks.slice(0, 2)) push(`n:${n.id}`, "network", n.name);
  if (s.firstAirDate) push(`era:${s.firstAirDate.slice(0, 3)}0`, "era", `années ${s.firstAirDate.slice(0, 3)}0`);

  // Fusion des doublons (une personne à la fois créatrice et actrice…) : on garde le plus fort
  const merged = new Map<string, Token>();
  for (const t of tokens) {
    const prev = merged.get(t.key);
    if (!prev || prev.w < t.w) merged.set(t.key, t);
  }
  return [...merged.values()];
}

const genreCache = new WeakMap<ShowData, string[]>();
export function tasteGenres(s: ShowData): string[] {
  let g = genreCache.get(s);
  if (!g) {
    g = deriveGenres(
      s.genres.map((x) => x.id),
      s.keywords.map((k) => k.name),
    );
    genreCache.set(s, g);
  }
  return g;
}

export type Vec = Map<string, number>;

export function buildIdf(shows: ShowData[]): Map<string, number> {
  const df = new Map<string, number>();
  for (const s of shows) for (const t of showTokens(s)) df.set(t.key, (df.get(t.key) ?? 0) + 1);
  const n = shows.length;
  const idf = new Map<string, number>();
  for (const [k, v] of df) idf.set(k, Math.log((n + 1) / (v + 1)) + 1);
  return idf;
}

export function vectorize(s: ShowData, idf: Map<string, number>): { vec: Vec; tokens: Map<string, Token> } {
  const vec: Vec = new Map();
  const tokens = new Map<string, Token>();
  const maxIdf = Math.max(1, ...idf.values());
  for (const t of showTokens(s)) {
    // Les jetons inconnus du corpus reçoivent l'idf maximal (rares par définition)
    // mais les genres restent bornés pour ne pas écraser les dimensions plus fines.
    const i = idf.get(t.key) ?? maxIdf;
    vec.set(t.key, t.w * (t.kind === "genre" ? Math.min(i, 2) : i));
    tokens.set(t.key, t);
  }
  return { vec: normalize(vec), tokens };
}

export function normalize(v: Vec): Vec {
  let n = 0;
  for (const x of v.values()) n += x * x;
  n = Math.sqrt(n);
  if (!n) return v;
  const out: Vec = new Map();
  for (const [k, x] of v) out.set(k, x / n);
  return out;
}

export function dot(a: Vec, b: Vec): number {
  const [small, big] = a.size < b.size ? [a, b] : [b, a];
  let s = 0;
  for (const [k, x] of small) {
    const y = big.get(k);
    if (y) s += x * y;
  }
  return s;
}

export function addScaled(target: Vec, v: Vec, f: number) {
  for (const [k, x] of v) target.set(k, (target.get(k) ?? 0) + x * f);
}
