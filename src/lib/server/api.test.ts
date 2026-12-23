import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { addPerson, testDb } from "@/test/db";

const who = vi.hoisted(() => ({ email: null as string | null, db: null as unknown }));
vi.mock("./session", () => ({ sessionEmail: async () => who.email }));
vi.mock("./db", () => ({ getDb: () => who.db }));

import { api, ApiError } from "./api";
import { resolveRole } from "./roles";

let db: Awaited<ReturnType<typeof testDb>>;
beforeEach(async () => {
  db = await testDb();
  who.db = db;
  who.email = null;
  vi.unstubAllEnvs();
  vi.stubEnv("INITIAL_ADMIN_EMAILS", " Boss@Example.com ,second@example.com");
  vi.stubEnv("ENABLE_STUDENT_DASHBOARD", "true");
  await db.query("insert into staff (email, role) values ('oc@example.com', 'OC'), ('admin@example.com', 'ADMIN')");
  await addPerson(db, { email: "student@example.com" });
  await addPerson(db, { email: "oc@example.com" });
});

const request = (method = "GET", body?: unknown, headers: Record<string, string> = {}) =>
  new Request("https://app.test/api/x", {
    method, body: body === undefined ? undefined : JSON.stringify(body),
    headers: { host: "app.test", ...(method === "GET" ? {} : { origin: "https://app.test" }), ...headers },
  });

describe("resolveRole", () => {
  it.each([
    ["boss@example.com", "ADMIN"], ["ADMIN@example.com ", "ADMIN"], ["oc@example.com", "OC"],
    ["student@example.com", "STUDENT"], ["stranger@example.com", null], ["", null],
  ])("%s is %s", async (email, role) => expect(await resolveRole(db, email)).toBe(role));

  it("drops someone's access as soon as they are removed", async () => {
    await db.query("delete from staff where email = 'admin@example.com'");
    expect(await resolveRole(db, "admin@example.com")).toBeNull();
  });
});

describe("api", () => {
  const adminOnly = api(["ADMIN"], null, async ({ email }) => ({ email }));

  it("turns away signed-out and wrong-role callers", async () => {
    expect((await adminOnly(request())).status).toBe(401);
    for (const email of ["oc@example.com", "student@example.com", "stranger@example.com"]) {
      who.email = email;
      expect((await adminOnly(request())).status, email).toBe(403);
    }
    who.email = "admin@example.com";
    expect(await (await adminOnly(request())).json()).toEqual({ email: "admin@example.com" });
  });

  it("refuses changes sent from other sites", async () => {
    who.email = "admin@example.com";
    expect((await adminOnly(request("POST"))).status).toBe(200);
    expect((await adminOnly(request("POST", undefined, { origin: "https://evil.test" }))).status).toBe(403);
    expect((await adminOnly(request("POST", undefined, { origin: "null" }))).status).toBe(403);
  });

  it("closes the student side when the dashboard is off", async () => {
    const student = api(["STUDENT"], null, async () => ({ ok: true }));
    who.email = "student@example.com";
    expect((await student(request())).status).toBe(200);
    vi.stubEnv("ENABLE_STUDENT_DASHBOARD", "false");
    expect((await student(request())).status).toBe(403);
  });

  it("checks input, passes on friendly errors and hides internal ones", async () => {
    who.email = "admin@example.com";
    const named = api(["ADMIN"], z.object({ name: z.string("Enter a name.") }), async ({ body }) => body);
    expect(await (await named(request("POST", {}))).json()).toEqual({ error: "Enter a name." });
    const conflict = api(["ADMIN"], null, async () => { throw new ApiError(409, "Already there."); });
    expect((await conflict(request())).status).toBe(409);
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    const broken = await api(["ADMIN"], null, async () => { throw new Error("password=hunter2"); })(request());
    expect(broken.status).toBe(500);
    expect(await broken.text()).not.toContain("hunter2");
    quiet.mockRestore();
  });
});
