import { attachDatabasePool } from "@vercel/functions";
import { Pool } from "pg";
import { SUPABASE_CA } from "./supabase-ca";

export type Db = { query<T>(sql: string, params?: unknown[]): Promise<T[]> };

let pool: Pool | undefined;

export function getDb(): Db {
  if (!pool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error("DATABASE_URL is not set. See docs/SETUP.md.");
    pool = new Pool({ connectionString, max: 5, idleTimeoutMillis: 5_000, connectionTimeoutMillis: 8_000, ssl: { ca: SUPABASE_CA } });
    attachDatabasePool(pool); // closes idle connections before Vercel suspends the function
  }
  const current = pool;
  return { query: async <T,>(sql: string, params: unknown[] = []) => (await current.query(sql, params)).rows as T[] };
}
