import "dotenv/config";
import { defineConfig } from "prisma/config";

/**
 * Prisma 7 keeps connection URLs here rather than in schema.prisma.
 *
 * CLI commands (`db push`, `migrate`, `studio`) want the *direct* Neon URL —
 * the pooled one drops the session state DDL needs. Runtime is separate and
 * goes through the Neon serverless adapter in src/lib/prisma.ts.
 */
function migrationUrl(): string {
  const url = process.env.DIRECT_DATABASE_URL || process.env.DATABASE_URL;
  if (!url) {
    // Prisma's own message for this is "Connection url is empty", which says
    // nothing about where the value is meant to come from.
    throw new Error(
      "No database URL.\n\n" +
        "  Set DIRECT_DATABASE_URL (preferred) or DATABASE_URL in .env.\n" +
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
