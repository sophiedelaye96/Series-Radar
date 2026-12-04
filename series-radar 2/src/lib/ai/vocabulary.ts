/**
 * Vocabulaire contrôlé des traits qualitatifs (ambiance, rythme, narration, personnages, esthétique, thèmes).
 * L'IA étiquette chaque série avec ces traits ; le moteur de recommandation les compare entre séries.
 * Un vocabulaire fermé garantit que deux séries « lentes et atmosphériques » se rapprochent réellement.
 */
export const TRAIT_GROUPS = {
  ambiance: ["sombre", "lumineuse", "atmosphérique", "oppressante", "mélancolique", "feel-good", "humour noir", "absurde", "satirique", "onirique", "tendue"],
  rythme: ["lent", "contemplatif", "haletant", "rebondissements", "procédural", "addictif"],
  narration: ["non linéaire", "complexe", "chorale", "huis clos", "mystère central", "dialogues ciselés", "anthologie", "twist final"],
  personnages: ["personnages ambigus", "antihéros", "personnages attachants", "famille dysfonctionnelle", "héroïne forte", "duo d'enquêteurs"],
  esthétique: ["photographie soignée", "somptueux", "réaliste", "stylisé", "paysages marquants"],
  thèmes: ["pouvoir", "identité", "deuil", "paranoïa", "rédemption", "mémoire", "survie", "justice", "amour impossible", "secret de famille", "technologie", "temps", "guerre froide", "lutte des classes"],
} as const;

export const ALL_TRAITS: string[] = Object.values(TRAIT_GROUPS).flat();

export const traitGroup = (t: string) =>
  (Object.entries(TRAIT_GROUPS) as [string, readonly string[]][]).find(([, list]) => list.includes(t))?.[0] ?? "thèmes";
