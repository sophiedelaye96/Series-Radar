import { tasteGenres } from "./reco/features";
import { subscribedProviders, type Scored } from "./reco/engine";
import { GENRE_LABEL } from "./taxonomy";

/** Données sérialisables d'une carte de recommandation (passées aux composants client). */
export type CardData = {
  id: number;
  name: string;
  posterPath: string | null;
  year: string | null;
  firstAirDate: string | null;
  platforms: string[];
  onMyPlatforms: boolean;
  score: number;
  headline: string;
  reasons: string[];
  genres: { slug: string; label: string }[];
  discovery: boolean;
  gem: boolean;
  inWatchlist: boolean;
  voteAverage: number | null;
  seasons: number | null;
  note?: string | null; // ligne contextuelle (date de sortie, saison…)
  noteTone?: "neutral" | "live" | "unconfirmed";
};

export function toCard(s: Scored, region: string, extra: Partial<CardData> = {}): CardData {
  const show = s.show;
  return {
    id: show.id,
    name: show.name,
    posterPath: show.posterPath ?? null,
    year: show.firstAirDate?.slice(0, 4) ?? null,
    firstAirDate: show.firstAirDate,
    platforms: [...new Set(subscribedProviders(show, region).map((p) => p.name))].slice(0, 3),
    onMyPlatforms: s.onMyPlatforms,
    score: s.score,
    headline: s.headline,
    reasons: s.reasons.map((r) => r.text),
    genres: tasteGenres(show).map((g) => ({ slug: g, label: GENRE_LABEL[g] ?? g })),
    discovery: !!s.discovery,
    gem: !!s.gem,
    inWatchlist: !!s.inWatchlist,
    voteAverage: (show.voteCount ?? 0) >= 10 ? (show.voteAverage ?? null) : null,
    seasons: show.seasons ?? null,
    ...extra,
  };
}
