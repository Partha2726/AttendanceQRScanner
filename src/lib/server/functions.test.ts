import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { addPerson, addRound, testDb } from "@/test/db";

let db: Awaited<ReturnType<typeof testDb>>;
beforeEach(async () => { db = await testDb(); });

type Result = { result: string; name?: string; round?: string; scannedBy?: string; checkedInAt?: string; reason?: string; batchId?: string; people?: { id: string; regNumber: string }[] };
const call = async (sql: string, params: unknown[]) => (await db.query<{ r: Result }>(`select ${sql} as r`, params))[0].r;
const scan = (token: string, by = "oc@example.com", request: string | null = randomUUID()) =>
  call("check_in($1, null, $2, 'SCAN', $3)", [token, by, request]);
const claim = (size = 15, bulk = 450, walkIn = 490) => call("claim_email_batch($1, $2, $3, 300)", [size, bulk, walkIn]);
const count = async (table: string) => (await db.query<{ n: number }>(`select count(*)::int as n from ${table}`))[0].n;

describe("check_in", () => {
  it("checks someone in once, then reports the original time and scanner", async () => {
    const p = await addPerson(db, { name: "Asha" });
    await addRound(db, "Entry", true);
    const first = await scan(p.qr_token, "first@example.com");
    expect(first).toMatchObject({ result: "CHECKED_IN", name: "Asha", round: "Entry" });
    const second = await scan(p.qr_token, "second@example.com");
    expect(second).toMatchObject({ result: "ALREADY", scannedBy: "first@example.com", checkedInAt: first.checkedInAt });
    expect(await count("attendance_logs")).toBe(1);
  });

  it("answers a repeated request as checked in, because its first reply was lost", async () => {
    const p = await addPerson(db);
    await addRound(db, "Entry", true);
    const request = randomUUID();
    await scan(p.qr_token, "oc@example.com", request);
    expect((await scan(p.qr_token, "oc@example.com", request)).result).toBe("CHECKED_IN");
    expect((await scan(p.qr_token, "oc@example.com", null)).result).toBe("ALREADY");
  });

  it("refuses unknown codes and missing rounds, and allows the next round", async () => {
    const p = await addPerson(db);
    expect((await scan(randomUUID())).result).toBe("UNKNOWN");
    expect((await scan(p.qr_token)).result).toBe("NO_ACTIVE_ROUND");
    await addRound(db, "Entry", true);
    const lunch = await addRound(db, "Lunch");
    await scan(p.qr_token);
    await db.query("select activate_round($1)", [lunch]);
    expect(await scan(p.qr_token)).toMatchObject({ result: "CHECKED_IN", round: "Lunch" });
  });
});

describe("rounds", () => {
  it("keeps exactly one round active", async () => {
    await addRound(db, "Entry", true);
    const lunch = await addRound(db, "Lunch");
    await expect(addRound(db, "Other", true)).rejects.toThrow(/rounds_one_active_idx/);
    await expect(addRound(db, " lunch ")).rejects.toThrow(/rounds_name_idx/);
    await db.query("select activate_round($1)", [lunch]);
    expect(await db.query("select name from rounds where is_active")).toEqual([{ name: "Lunch" }]);
    expect((await db.query<{ ok: boolean }>("select activate_round($1) as ok", [randomUUID()]))[0].ok).toBe(false);
    expect(await db.query("select name from rounds where is_active")).toEqual([{ name: "Lunch" }]);
  });
});

describe("register_walk_in", () => {
  const walkIn = (reg: string, request = randomUUID()) =>
    call("register_walk_in($1, $2, $3, 'oc@example.com', $4)", [" Ravi ", reg, " Ravi@Example.com ", request]);

  it("creates, checks in and queues the pass in one step", async () => {
    await addRound(db, "Entry", true);
    expect(await walkIn(" 24bce1 ")).toMatchObject({ result: "CHECKED_IN", name: "Ravi", regNumber: "24BCE1" });
    expect(await db.query("select email, email_status, is_walk_in from participants")).toEqual([
      { email: "ravi@example.com", email_status: "QUEUED", is_walk_in: true },
    ]);
  });
  it("saves nothing without an active round", async () => {
    expect((await walkIn("24BCE1")).result).toBe("NO_ACTIVE_ROUND");
    expect(await count("participants")).toBe(0);
  });
  it("offers the existing person instead of checking them in", async () => {
    await addRound(db, "Entry", true);
    await addPerson(db, { reg: "24BCE1", name: "Real Name" });
    expect(await walkIn("24bce1")).toMatchObject({ result: "EXISTS", name: "Real Name" });
    expect(await count("attendance_logs")).toBe(0);
  });
  it("answers a repeated request as checked in", async () => {
    await addRound(db, "Entry", true);
    const request = randomUUID();
    await walkIn("24BCE1", request);
    expect((await walkIn("24BCE1", request)).result).toBe("CHECKED_IN");
  });
});

describe("claim_email_batch", () => {
  const send = (n: number, hoursAgo = 1) =>
    db.query("insert into email_sends (sent_at) select now() - make_interval(hours => $2) from generate_series(1, $1)", [n, hoursAgo]);

  it("takes queued people only, walk-ins first, and one batch at a time", async () => {
    await addPerson(db, { status: "PENDING" });
    await addPerson(db, { status: "SENT" });
    await addPerson(db, { status: "QUEUED", reg: "BULK" });
    await addPerson(db, { status: "QUEUED", reg: "WALKIN", walkIn: true });
    const batch = await claim();
    expect(batch.people?.map((p) => p.regNumber)).toEqual(["WALKIN", "BULK"]);
    expect((await claim()).result).toBe("BUSY");
  });
  it("releases people when a batch dies", async () => {
    await addPerson(db, { status: "QUEUED", reg: "A" });
    await claim();
    await db.query("update app_state set batch_until = now() - interval '1 second'");
    expect((await claim()).people?.map((p) => p.regNumber)).toEqual(["A"]);
  });
  it("stops bulk mail at its cap while walk-ins may go a little further", async () => {
    await send(448);
    for (const reg of ["B1", "B2", "B3"]) await addPerson(db, { status: "QUEUED", reg });
    expect((await claim()).people).toHaveLength(2);
    await db.query("update app_state set batch_until = null");
    await send(2);
    expect((await claim()).result).toBe("CAP_REACHED");
    await addPerson(db, { status: "QUEUED", reg: "W1", walkIn: true });
    expect((await claim()).people?.map((p) => p.regNumber)).toEqual(["W1"]);
  });
  it("ignores emails older than 24 hours, and says when it is empty or paused", async () => {
    await send(450, 25);
    expect((await claim()).result).toBe("EMPTY");
    await addPerson(db, { status: "QUEUED" });
    await db.query("update app_state set paused_reason = 'Gmail said no'");
    expect(await claim()).toMatchObject({ result: "PAUSED", reason: "Gmail said no" });
    await db.query("update app_state set paused_reason = null");
    expect((await claim()).result).toBe("CLAIMED");
  });
});

describe("reset_event", () => {
  const setUp = async () => {
    const p = await addPerson(db, { status: "SENT" });
    await addRound(db, "Entry", true);
    await scan(p.qr_token);
    await db.query("insert into email_sends default values");
  };
  const reset = (emails: boolean, fresh: boolean) => call("reset_event($1, $2)", [emails, fresh]);
  const status = async () => (await db.query<{ email_status: string }>("select email_status from participants"))[0]?.email_status;

  it("clears attendance only, leaving email statuses alone", async () => {
    await setUp();
    expect(await reset(false, false)).toMatchObject({ result: "DONE", checkIns: 1 });
    expect(await count("attendance_logs")).toBe(0);
    expect(await status()).toBe("SENT");
    expect(await count("rounds")).toBe(1);
  });
  it("resets email statuses only when asked", async () => {
    await setUp();
    await reset(true, false);
    expect(await status()).toBe("PENDING");
    expect(await count("email_sends")).toBe(1);
  });
  it("starts a new event but remembers how many emails went out", async () => {
    await setUp();
    await reset(false, true);
    for (const table of ["participants", "rounds", "attendance_logs"]) expect(await count(table)).toBe(0);
    expect(await count("email_sends")).toBe(1);
    expect(await count("app_state")).toBe(1);
  });
  it("refuses while a batch is sending", async () => {
    await setUp();
    await addPerson(db, { status: "QUEUED" });
    await claim();
    expect((await reset(true, true)).result).toBe("SENDING");
    expect(await count("attendance_logs")).toBe(1);
  });
});

describe("public access", () => {
  it("gives the public roles nothing", async () => {
    const tables = await db.query<{ name: string }>("select tablename as name from pg_tables where schemaname = 'public'");
    const functions = await db.query<{ sig: string }>("select p.oid::regprocedure::text as sig from pg_proc p where pronamespace = 'public'::regnamespace");
    expect(tables.length).toBe(9);
    expect(functions.length).toBe(5);
    for (const role of ["anon", "authenticated"]) {
      for (const { name } of tables)
        for (const right of ["select", "insert", "update", "delete"])
          expect((await db.query<{ ok: boolean }>("select has_table_privilege($1, $2, $3) as ok", [role, `public.${name}`, right]))[0].ok, `${role} ${right} ${name}`).toBe(false);
      for (const { sig } of functions)
        expect((await db.query<{ ok: boolean }>("select has_function_privilege($1, $2, 'execute') as ok", [role, sig]))[0].ok, `${role} ${sig}`).toBe(false);
    }
    const open = await db.query("select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity");
    expect(open).toEqual([]);
  });
});
