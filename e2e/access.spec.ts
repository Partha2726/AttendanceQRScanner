import { readdirSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";
import { addPerson, emptyDatabase, PEOPLE, signIn, sql, startRound, type Who } from "./helpers";

test.beforeAll(async () => {
  await emptyDatabase();
  await addPerson("Student", "E2E1", PEOPLE.student);
});

/** Found from the files, so a new endpoint can't be forgotten here. */
const routes = readdirSync("src/app/api", { recursive: true, encoding: "utf8" })
  .filter((f) => f.endsWith("route.ts") && !f.startsWith("keep-awake")) // private on Vercel, and only says "still here"
  .map((f) => `/api/${f.replace(/\/route\.ts$/, "").replace("[id]", "00000000-0000-4000-8000-000000000000")}`);
const allowed = (route: string, who: Who) => {
  if (route.startsWith("/api/admin/")) return who === "admin";
  if (route.startsWith("/api/scan/")) return ["admin", "oc"].includes(who);
  return who === "student";
};
const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"] as const;

test("every endpoint refuses signed-out visitors", async ({ request, baseURL }) => {
  expect(routes.length).toBeGreaterThan(20);
  for (const route of routes) for (const method of METHODS) {
    const status = (await request.fetch(route, { method, headers: { origin: baseURL! } })).status();
    expect([401, 405], `${method} ${route}`).toContain(status);
  }
});

for (const who of ["oc", "student", "stranger"] as const) {
  test(`every endpoint refuses ${who} where it should`, async ({ context, baseURL }) => {
    await signIn(context, who);
    for (const route of routes.filter((r) => !allowed(r, who))) for (const method of METHODS) {
      const status = (await context.request.fetch(route, { method, headers: { origin: baseURL! } })).status();
      expect([403, 405], `${who} ${method} ${route}`).toContain(status);
    }
  });
}

test("each role lands on its own page and can't open the others", async ({ browser }) => {
  for (const [who, home, closed] of [["admin", "/admin", ["/student"]], ["oc", "/scan", ["/admin", "/admin/team", "/student"]], ["student", "/student", ["/admin", "/admin/participants", "/scan"]], ["stranger", "/no-access", ["/admin", "/scan", "/student"]]] as const) {
    const context = await browser.newContext();
    await signIn(context, who);
    const page = await context.newPage();
    for (const path of ["/", ...closed]) {
      await page.goto(path);
      await expect(page, `${who} opening ${path}`).toHaveURL(new RegExp(`${home}$`));
    }
    if (who === "stranger") await expect(page.getByText(PEOPLE.stranger)).toBeVisible();
    await context.close();
  }
});

test("a signed-out visitor is asked to sign in", async ({ page }) => {
  for (const path of ["/", "/admin", "/scan", "/student", "/no-access"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login$/);
  }
  await expect(page.getByRole("link", { name: "Sign in with Google" })).toBeVisible();
});

test("an account that didn't come from Google gets nothing", async ({ context }) => {
  const admin = createClient(process.env.SUPABASE_TEST_URL!, process.env.SUPABASE_TEST_SECRET_KEY!, { auth: { persistSession: false } });
  await signIn(context, "stranger");
  const { data } = await admin.auth.admin.listUsers({ perPage: 200 });
  const boss = data.users.find((u) => u.email === PEOPLE.stranger)!;
  await admin.auth.admin.updateUserById(boss.id, { app_metadata: { provider: "email", providers: ["email"] } });
  await signIn(context, "stranger");
  expect((await context.request.get("/api/scan/state")).status()).toBe(401);
  await admin.auth.admin.deleteUser(boss.id);
});

test("removing someone from the team cuts them off immediately", async ({ context }) => {
  await signIn(context, "oc2");
  expect((await context.request.get("/api/scan/state")).status()).toBe(200);
  await sql("delete from staff where email = $1", [PEOPLE.oc2]);
  expect((await context.request.get("/api/scan/state")).status()).toBe(403);
});

test("the public database key can't read or change anything", async () => {
  const open = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false } });
  const tables = await sql<{ t: string }>("select tablename as t from pg_tables where schemaname = 'public'");
  expect(tables.length).toBe(9);
  for (const { t } of tables) {
    const read = await open.from(t).select("*").limit(1);
    expect(read.data, `read ${t}`).toBeNull();
    expect(read.error, `read ${t}`).toBeTruthy();
    expect((await open.from(t).delete().not("created_at", "is", null)).error, `delete ${t}`).toBeTruthy();
  }
  expect((await open.rpc("reset_event", { p_reset_emails: true, p_new_event: true })).error).toBeTruthy();
  expect((await open.rpc("check_in", { p_token: null, p_participant: null, p_by: "x", p_method: "SCAN", p_request: null })).error).toBeTruthy();
  expect((await sql<{ n: number }>("select count(*)::int as n from participants"))[0].n).toBe(1);
});

test("twenty scans of one pass at the same moment make one check-in", async ({ context, baseURL }) => {
  await signIn(context, "oc");
  const round = await startRound("Race");
  const person = await addPerson("Racer", "E2ERACE");
  const answers = await Promise.all(Array.from({ length: 20 }, async () =>
    (await (await context.request.post("/api/scan/check-in", { headers: { origin: baseURL! }, data: { code: person.token, requestId: crypto.randomUUID() } })).json()).result));
  expect(answers.filter((a) => a === "CHECKED_IN")).toHaveLength(1);
  expect(answers.filter((a) => a === "ALREADY")).toHaveLength(19);
  expect((await sql<{ n: number }>("select count(*)::int as n from attendance_logs where round_id = $1", [round]))[0].n).toBe(1);
});

test("two batches at the same moment never take the same person", async () => {
  for (let i = 0; i < 6; i++) await addPerson(`Queued ${i}`, `E2EQ${i}`);
  await sql("update participants set email_status = 'QUEUED' where reg_number like 'E2EQ%'");
  const claims = await Promise.all([1, 2, 3].map(() => sql<{ r: { result: string } }>("select claim_email_batch(3, 450, 490, 60) as r")));
  expect(claims.map(([c]) => c.r.result).sort()).toEqual(["BUSY", "BUSY", "CLAIMED"]);
});
