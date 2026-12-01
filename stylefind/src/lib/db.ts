/* PostgreSQL access. A single pool per process; request context is applied per transaction for RLS. */
import { Pool, type PoolClient, type QueryResultRow } from "pg";
import { env } from "./env";

declare global {
  // eslint-disable-next-line no-var
  var __sfPool: Pool | undefined;
  // eslint-disable-next-line no-var
  var __sfPostgis: boolean | undefined;
}

export function pool(): Pool {
  if (!globalThis.__sfPool) {
    globalThis.__sfPool = new Pool({
      connectionString: env.databaseUrl,
      max: Number(process.env.DATABASE_POOL_MAX ?? 10),
      idleTimeoutMillis: 30_000,
      ssl: env.databaseSsl ? { rejectUnauthorized: true } : undefined,
      statement_timeout: 10_000,
    });
  }
  return globalThis.__sfPool;
}

export async function q<T extends QueryResultRow = QueryResultRow>(text: string, params: unknown[] = []): Promise<T[]> {
  const r = await pool().query<T>(text, params as never[]);
  return r.rows;
}

export async function one<T extends QueryResultRow = QueryResultRow>(text: string, params: unknown[] = []): Promise<T | null> {
  const rows = await q<T>(text, params);
  return rows[0] ?? null;
}

export type DbContext = { userId?: string | null; role: "anonymous" | "customer" | "merchant" | "admin" | "super_admin" | "system" };

/** Runs fn in a transaction with app.user_id / app.role set, so row-level security policies apply. */
export async function tx<T>(ctx: DbContext, fn: (c: PoolClient) => Promise<T>): Promise<T> {
  const c = await pool().connect();
  try {
    await c.query("BEGIN");
    await c.query("SELECT set_config('app.user_id', $1, true), set_config('app.role', $2, true)", [ctx.userId ?? "", ctx.role]);
    const out = await fn(c);
    await c.query("COMMIT");
    return out;
  } catch (e) {
    await c.query("ROLLBACK").catch(() => {});
    throw e;
  } finally {
    c.release();
  }
}

export async function hasPostgis(): Promise<boolean> {
  if (globalThis.__sfPostgis === undefined) {
    const r = await one<{ ok: boolean }>("SELECT EXISTS (SELECT 1 FROM pg_extension WHERE extname='postgis') AS ok");
    globalThis.__sfPostgis = !!r?.ok;
  }
  return globalThis.__sfPostgis;
}

/**
 * Queries that run as the trusted system role (bypassing per-user RLS scoping). Only call these
 * after the caller has been authorised in code (admin checks, merchant ownership checks, webhooks).
 */
export async function qSystem<T extends QueryResultRow = QueryResultRow>(text: string, params: unknown[] = []): Promise<T[]> {
  return tx({ role: "system" }, async (c) => (await c.query<T>(text, params as never[])).rows);
}
export async function oneSystem<T extends QueryResultRow = QueryResultRow>(text: string, params: unknown[] = []): Promise<T | null> {
  return (await qSystem<T>(text, params))[0] ?? null;
}
