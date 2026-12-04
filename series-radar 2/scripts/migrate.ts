/** Applique les migrations (au déploiement Netlify, ou à la main : npm run db:migrate). */
import "./env";
import { join } from "node:path";
import { migrate } from "drizzle-orm/libsql/migrator";
import { db } from "../src/lib/db";

(async () => {
  if (!process.env.TURSO_DATABASE_URL) console.log("TURSO_DATABASE_URL absent : migration de la base locale.");
  await migrate(db, { migrationsFolder: join(process.cwd(), "drizzle") });
  console.log("Base de données à jour.");
  process.exit(0);
})().catch((e) => {
  console.error("Échec de la migration :", e);
  process.exit(1);
});
