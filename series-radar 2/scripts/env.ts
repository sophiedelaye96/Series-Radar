// Charge le fichier .env pour les scripts lancés hors de Next.js (worker, scan). Sans effet s'il n'existe pas.
try {
  process.loadEnvFile(".env");
} catch {
  /* variables fournies par l'environnement (GitHub Actions, Docker…) */
}
