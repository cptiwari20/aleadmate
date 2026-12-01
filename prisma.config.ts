import "dotenv/config";
import { defineConfig } from "prisma/config";

/**
 * Prisma 7 keeps connection URLs here rather than in schema.prisma.
 *
 * CLI commands (`db push`, `migrate`, `studio`) want the *direct* Neon URL —
 * the pooled one drops the session state DDL needs. Runtime is separate and
 * goes through the Neon serverless adapter in src/lib/prisma.ts.
 */
/**
 * Mirrors DIRECT_KEYS/POOLED_KEYS in src/lib/env.ts. Inlined rather than
 * imported: Prisma loads this config with its own loader, which does not know
 * the app's path aliases. Neon's Vercel integration never creates
 * DIRECT_DATABASE_URL, so the unpooled aliases have to be accepted here too.
 */
const CANDIDATES = [
  "DIRECT_DATABASE_URL",
  "DATABASE_URL_UNPOOLED",
  "DATABASE_POSTGRES_URL_NON_POOLING",
  "POSTGRES_URL_NON_POOLING",
  "DATABASE_URL",
  "DATABASE_POSTGRES_PRISMA_URL",
  "POSTGRES_PRISMA_URL",
];

function migrationUrl(): string {
  const url = CANDIDATES.map((key) => process.env[key]).find(
    (value) => value && !/USER:PASSWORD|HOST\.neon\.tech/i.test(value),
  );
  if (!url) {
    // Prisma's own message for this is "Connection url is empty", which says
    // nothing about where the value is meant to come from.
    throw new Error(
      "No database URL.\n\n" +
        "  Set one of these in .env (first match wins):\n" +
        `    ${CANDIDATES.join(", ")}\n` +
        "  On Vercel: Settings -> Environment Variables -> copy the value.\n" +
        "  The direct (unpooled) URL is the one schema changes need.\n",
    );
  }
  return url;
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  datasource: {
    url: migrationUrl(),
  },
  migrations: {
    seed: "tsx scripts/seed.ts",
  },
});
