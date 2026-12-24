import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import type { Db } from "@/lib/server/db";

const MIGRATIONS = "supabase/migrations";

type TestDb = Db & { raw: PGlite };
let shared: Promise<TestDb> | undefined;

/** An empty Postgres (in memory) with the real migrations and Supabase's public roles. */
export async function testDb(): Promise<TestDb> {
  shared ??= create();
  const db = await shared;
  const tables = await db.query<{ t: string }>("select tablename as t from pg_tables where schemaname = 'public'");
  await db.raw.exec(`truncate ${tables.map((x) => x.t).join(", ")} restart identity; insert into app_state default values;`);
  return db;
}

async function create(): Promise<TestDb> {
  const raw = new PGlite();
  await raw.exec("create role anon; create role authenticated; grant usage on schema public to anon, authenticated;");
  for (const file of readdirSync(MIGRATIONS).sort()) {
    await raw.exec(readFileSync(`${MIGRATIONS}/${file}`, "utf8"));
  }
  return { raw, query: async <T,>(sql: string, params: unknown[] = []) => (await raw.query<T>(sql, params)).rows };
}

let counter = 0;
export async function addPerson(db: Db, over: { name?: string; reg?: string; email?: string; status?: string; walkIn?: boolean } = {}) {
  counter += 1;
  const [row] = await db.query<{ id: string; qr_token: string; reg_number: string; email: string }>(
    `insert into participants (name, reg_number, email, email_status, is_walk_in)
     values ($1, $2, $3, $4, $5) returning id, qr_token, reg_number, email`,
    [
      over.name ?? `Person ${counter}`,
      over.reg ?? `24TEST${String(counter).padStart(4, "0")}`,
      over.email ?? `person${counter}@example.com`,
      over.status ?? "PENDING",
      over.walkIn ?? false,
    ],
  );
  return row;
}

export async function addRound(db: Db, name: string, active = false) {
  const [row] = await db.query<{ id: string }>("insert into rounds (name, is_active) values ($1, $2) returning id", [name, active]);
  return row.id;
}
