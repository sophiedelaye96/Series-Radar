import { env, isAiEnabled } from "../env";
import type { ShowData } from "../sources";
import { ALL_TRAITS, TRAIT_GROUPS } from "./vocabulary";

/**
 * Couche IA optionnelle (API Anthropic).
 * - tagShows : décrit chaque série par des traits qualitatifs (ambiance, rythme, narration…)
 * - analyzeTaste : rédige le portrait de goûts de l'utilisateur
 * Sans clé, le moteur reste fonctionnel grâce aux genres, mots-clés, créateurs et distribution.
 */

async function ask(system: string, prompt: string, maxTokens = 2000): Promise<string> {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": env.anthropicKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: env.anthropicModel,
      max_tokens: maxTokens,
      system,
      messages: [{ role: "user", content: prompt }],
    }),
  });
  if (!res.ok) throw new Error(`Anthropic ${res.status}: ${await res.text()}`);
  const json = (await res.json()) as { content: { type: string; text?: string }[] };
  return json.content.map((c) => c.text ?? "").join("");
}

function extractJson<T>(text: string): T | null {
  const m = text.match(/```(?:json)?\s*([\s\S]*?)```/) ?? text.match(/(\{[\s\S]*\}|\[[\s\S]*\])/);
  try {
    return JSON.parse(m ? m[1] : text) as T;
  } catch {
    return null;
  }
}

const describe = (s: ShowData) =>
  [
    `id=${s.id}`,
    `titre: ${s.name}${s.originalName && s.originalName !== s.name ? ` (${s.originalName})` : ""}`,
    s.firstAirDate ? `année: ${s.firstAirDate.slice(0, 4)}` : null,
    `genres: ${s.genres.map((g) => g.name).join(", ")}`,
    s.keywords.length ? `mots-clés: ${s.keywords.slice(0, 20).map((k) => k.name).join(", ")}` : null,
    s.creators.length ? `créateurs: ${s.creators.map((c) => c.name).join(", ")}` : null,
    `pays: ${s.countries.join(", ")}`,
    s.overview ? `synopsis: ${s.overview.slice(0, 600)}` : null,
  ]
    .filter(Boolean)
    .join("\n");

/** Étiquette des séries avec le vocabulaire contrôlé. Renvoie {id: traits[]}. */
export async function tagShows(shows: ShowData[]): Promise<Record<number, string[]>> {
  if (!isAiEnabled() || !shows.length) return {};
  const vocab = Object.entries(TRAIT_GROUPS)
    .map(([g, list]) => `- ${g} : ${list.join(", ")}`)
    .join("\n");
  const system =
    "Tu es un critique de séries TV exigeant. Tu caractérises chaque série par 4 à 8 traits qualitatifs, choisis UNIQUEMENT dans le vocabulaire fourni. " +
    "Tu te fondes sur ta connaissance de la série si tu la connais, sinon sur les informations fournies. N'invente pas de traits hors vocabulaire. " +
    "Réponds uniquement par un objet JSON {\"<id>\": [\"trait\", ...]}.";
  const prompt = `Vocabulaire autorisé :\n${vocab}\n\nSéries :\n\n${shows.map(describe).join("\n\n---\n\n")}`;
  const text = await ask(system, prompt, 2500);
  const parsed = extractJson<Record<string, string[]>>(text) ?? {};
  const out: Record<number, string[]> = {};
  for (const [id, traits] of Object.entries(parsed)) {
    if (Array.isArray(traits)) out[Number(id)] = traits.filter((t) => ALL_TRAITS.includes(t)).slice(0, 8);
  }
  return out;
}

export type TasteTrait = { label: string; detail: string };
export type TasteAnalysis = { summary: string; traits: TasteTrait[] };

/** Portrait de goûts : ce qui relie les séries aimées au-delà du genre. */
export async function analyzeTaste(input: { loved: { show: ShowData; rating: number | null }[]; disliked: ShowData[] }): Promise<TasteAnalysis | null> {
  if (!isAiEnabled() || input.loved.length < 2) return null;
  const system =
    "Tu es un programmateur de festival de séries. À partir des séries qu'une personne a aimées et rejetées, tu identifies ce qui les relie réellement " +
    "(ambiance, rythme, narration, complexité des personnages, photographie, thèmes, univers), au-delà du simple genre. " +
    "Tu tutoies la personne, en français, avec un ton précis et chaleureux, sans flatterie. " +
    'Réponds en JSON : {"summary": "3 phrases maximum", "traits": [{"label": "2 à 4 mots", "detail": "1 phrase qui cite des séries de sa liste"}]} avec 4 à 6 traits.';
  const prompt =
    `Séries aimées :\n${input.loved.map(({ show, rating }) => `- ${show.name}${rating ? ` (${rating}/10)` : ""} — ${show.genres.map((g) => g.name).join(", ")}${show.aiTags?.length ? ` — traits: ${show.aiTags.join(", ")}` : ""}`).join("\n")}` +
    `\n\nSéries abandonnées ou détestées :\n${input.disliked.map((s) => `- ${s.name}`).join("\n") || "(aucune)"}`;
  const text = await ask(system, prompt, 1200);
  const parsed = extractJson<TasteAnalysis>(text);
  if (!parsed?.summary) return null;
  return { summary: parsed.summary, traits: (parsed.traits ?? []).slice(0, 6) };
}
