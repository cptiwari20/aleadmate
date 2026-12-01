import { isDatabaseConfigured, knownDatabaseKeys, optionalEnv } from "@/lib/env";
import { getPrisma } from "@/lib/prisma";
import { storeMode } from "@/lib/waitlist/store";

export const dynamic = "force-dynamic";

/**
 * Deployment diagnostics. Never a value — only booleans, variable *names*, and
 * the public commit sha — so this is safe to leave up, though it can be deleted
 * once the environment is settled.
 */
/** Error identity only — never the message, which can carry the DB host. */
function codeOf(error: unknown): string {
  const code = (error as { code?: unknown }).code;
  if (typeof code === "string") return code;
  return error instanceof Error ? error.name : "unknown";
}

/**
 * Distinguishes "the database is unreachable" from "the database is fine but
 * this schema was never pushed to it" — different fixes, and guessing between
 * them has already cost a round trip.
 */
async function databaseStatus() {
  if (!isDatabaseConfigured()) return { state: "not-configured" as const };

  try {
    const prisma = getPrisma();
    await prisma.$queryRaw`SELECT 1`;
    try {
      const rows = await prisma.waitlistSignup.count();
      return { state: "ready" as const, waitlistRows: rows };
    } catch (error) {
      return { state: "schema-missing" as const, code: codeOf(error) };
    }
  } catch (error) {
    return { state: "unreachable" as const, code: codeOf(error) };
  }
}

export async function GET() {
  // Names only. A typo or a variable scoped to the wrong environment shows up
  // here immediately, without exposing a single character of any secret.
  const slackVarNames = Object.keys(process.env)
    .filter((key) => /slack/i.test(key))
    .sort();

  const body = {
    ok: true,
    commit: (optionalEnv("VERCEL_GIT_COMMIT_SHA") ?? "local").slice(0, 7),
    nodeEnv: process.env.NODE_ENV ?? null,
    vercelEnv: optionalEnv("VERCEL_ENV") ?? null,
    storeMode: storeMode(),
    databaseConfigured: isDatabaseConfigured(),
    databaseVarNames: knownDatabaseKeys(),
    database: await databaseStatus(),
    slackConfigured: Boolean(optionalEnv("SLACK_WAITLIST_WEBHOOK_URL")),
    slackVarNames,
    appUrlConfigured: Boolean(optionalEnv("NEXT_PUBLIC_APP_URL")),
  };

  return Response.json(body, { headers: { "Cache-Control": "no-store" } });
}
