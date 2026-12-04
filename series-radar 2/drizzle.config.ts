import { defineConfig } from "drizzle-kit";

try {
  process.loadEnvFile(".env");
} catch {}

const turso = process.env.TURSO_DATABASE_URL?.trim();

export default turso
  ? defineConfig({
      dialect: "turso",
      schema: "./src/lib/schema.ts",
      out: "./drizzle",
      dbCredentials: { url: turso, authToken: process.env.TURSO_AUTH_TOKEN?.trim() },
    })
  : defineConfig({
      dialect: "sqlite",
      schema: "./src/lib/schema.ts",
      out: "./drizzle",
      dbCredentials: { url: `file:${process.env.DATABASE_PATH || "./data/series-radar.db"}` },
    });
