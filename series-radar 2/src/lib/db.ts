import { createClient } from "@libsql/client";
import { drizzle, type LibSQLDatabase } from "drizzle-orm/libsql";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import * as schema from "./schema";

/**
 * Base de données libSQL (compatible SQLite).
 *  - En ligne (Netlify, Vercel…) : Turso, via TURSO_DATABASE_URL + TURSO_AUTH_TOKEN.
 *  - En local : un fichier SQLite (DATABASE_PATH, par défaut data/series-radar.db), migré automatiquement.
 */
type DB = LibSQLDatabase<typeof schema>;
const g = globalThis as unknown as { __srDb?: DB; __srMigrated?: Promise<void> };

const remoteUrl = process.env.TURSO_DATABASE_URL?.trim();

function open(): DB {
  let url = remoteUrl;
  if (!url && (process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.VERCEL)) {
    throw new Error(
      "Base de données non configurée : sur un hébergement serverless (Netlify…), renseigne TURSO_DATABASE_URL et TURSO_AUTH_TOKEN dans les variables d'environnement du site, puis redéploie.",
    );
  }
  if (!url) {
    const file = process.env.DATABASE_PATH || join(process.cwd(), "data", "series-radar.db");
    mkdirSync(join(file, ".."), { recursive: true });
    url = `file:${file}`;
  }
  const client = createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN?.trim() || undefined });
  return drizzle(client, { schema });
}

export const db: DB = g.__srDb ?? (g.__srDb = open());
export * as t from "./schema";

/**
 * Base locale : applique les migrations au premier accès.
 * Base Turso : les migrations sont appliquées au déploiement (npm run db:migrate dans la commande de build).
 */
export function ensureDb(): Promise<void> {
  if (remoteUrl) return Promise.resolve();
  g.__srMigrated ??= import("drizzle-orm/libsql/migrator").then(({ migrate }) => migrate(db, { migrationsFolder: join(process.cwd(), "drizzle") }));
  return g.__srMigrated;
}

export function parseJson<T>(value: string | null | undefined, fallback: T): T {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}
