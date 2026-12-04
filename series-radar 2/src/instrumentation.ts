// Démarrage du serveur : prépare la base locale (sans effet avec Turso, migrée au déploiement).
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { ensureDb } = await import("./lib/db");
    await ensureDb();
  }
}
