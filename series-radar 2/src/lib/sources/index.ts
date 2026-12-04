import { isDemoMode } from "../env";
import { demoSource } from "./demo";
import { tmdbSource } from "./tmdb";
import type { DataSource } from "./types";

/**
 * Point d'entrée unique des sources de données.
 * Ajouter une nouvelle source = implémenter DataSource puis la sélectionner ici
 * (ou la combiner : ex. TMDB pour les métadonnées + un service de disponibilité dédié).
 */
export function getSource(): DataSource {
  return isDemoMode() ? demoSource : tmdbSource;
}

export * from "./types";
