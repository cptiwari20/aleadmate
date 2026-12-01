/**
 * Env access is deliberately lazy and tolerant.
 *
 * Phase 0 renders the whole public site from version-controlled markdown, so a
 * missing DATABASE_URL must not break `next build`. Each consumer asserts only
 * what it actually needs, at the point it needs it.
 */

export function optionalEnv(key: string): string | undefined {
  const value = process.env[key];
  return value && value.length > 0 ? value : undefined;
}

export function requireEnv(key: string): string {
  const value = optionalEnv(key);
  if (!value) {
    throw new Error(
      `Missing required environment variable ${key}. Copy .env.example to .env and fill it in.`,
    );
  }
  return value;
}

/**
 * Values still carrying the .env.example placeholders count as unset.
 * Copying the example and filling in only some keys is the normal first move,
 * and a placeholder URL fails at connect time with a far more confusing error
 * than simply having no database configured.
 */
const PLACEHOLDER = /USER:PASSWORD|HOST\.neon\.tech|^your[-_]/i;

/**
 * Neon's Vercel integration does not create DATABASE_URL / DIRECT_DATABASE_URL.
 * It creates prefixed names like DATABASE_URL_UNPOOLED and
 * DATABASE_POSTGRES_PRISMA_URL, so accepting only our own names means a
 * correctly provisioned database looks unconfigured. First match wins.
 */
const POOLED_KEYS = [
  "DATABASE_URL",
  "DATABASE_POSTGRES_PRISMA_URL",
  "POSTGRES_PRISMA_URL",
  "DATABASE_POSTGRES_URL",
  "POSTGRES_URL",
] as const;

/** Schema changes need the direct (unpooled) connection. */
const DIRECT_KEYS = [
  "DIRECT_DATABASE_URL",
  "DATABASE_URL_UNPOOLED",
  "DATABASE_POSTGRES_URL_NON_POOLING",
  "POSTGRES_URL_NON_POOLING",
] as const;

function firstUsable(keys: readonly string[]): string | undefined {
  for (const key of keys) {
    const value = optionalEnv(key);
    if (value && !PLACEHOLDER.test(value)) return value;
  }
  return undefined;
}

/** Runtime connection, pooled where available. */
export const databaseUrl = () => firstUsable(POOLED_KEYS) ?? firstUsable(DIRECT_KEYS);

/** Migration connection, direct where available. */
export const directDatabaseUrl = () => firstUsable(DIRECT_KEYS) ?? firstUsable(POOLED_KEYS);

/** Names only, for diagnostics — never values. */
export const knownDatabaseKeys = () =>
  [...POOLED_KEYS, ...DIRECT_KEYS].filter((key) => Boolean(optionalEnv(key)));

export const isDatabaseConfigured = () => Boolean(databaseUrl());
