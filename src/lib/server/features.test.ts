import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { addPerson, addRound, testDb } from "@/test/db";
import { activateRound, activeRound, createRound, deleteRound, listRounds, markPresent, registerWalkIn, scanPass, searchPeople, stopRound } from "./checkin";
import { answerQuery, announce, askQuestion, listQueries, listTeam, myQuestions, removeFromTeam, setTeamRole, studentHome } from "./people";
import { alertDevices, isPushEndpoint, saveDevice } from "./push";
import { dashboard, exportCheckIns, listLogs, resetEvent } from "./reports";

let db: Awaited<ReturnType<typeof testDb>>;
beforeEach(async () => { db = await testDb(); });
afterEach(() => vi.unstubAllEnvs());
const BY = "oc@example.com";

describe("rounds", () => {
  it("creates, activates, stops and deletes", async () => {
    const entry = (await createRound(db, " Entry ", "09:30"))!;
    const lunch = (await createRound(db, "Lunch", null))!;
    expect(await createRound(db, "ENTRY", null)).toBeNull();
    expect(await activeRound(db)).toBeNull();
    await activateRound(db, entry);
    const p = await addPerson(db);
    await scanPass(db, p.qr_token, BY, randomUUID());
    expect(await listRounds(db)).toEqual([
      { id: entry, name: "Entry", scheduledTime: "09:30", isActive: true, checkIns: 1 },
      { id: lunch, name: "Lunch", scheduledTime: null, isActive: false, checkIns: 0 },
    ]);
    expect(await activeRound(db)).toEqual({ name: "Entry", checkIns: 1 });
    expect(await deleteRound(db, entry)).toBe("ACTIVE");
    expect(await stopRound(db, entry)).toBe(true);
    expect(await deleteRound(db, entry)).toBe("DELETED");
    expect((await listLogs(db, {})).total).toBe(0);
    expect(await deleteRound(db, entry)).toBe("MISSING");
  });
});

describe("checking people in", () => {
  it("treats any other QR code as unknown", async () => {
    await addRound(db, "Entry", true);
    for (const code of ["https://example.com", "", "'; drop table participants; --", "9b1deb4d"]) {
      expect(await scanPass(db, code, BY, randomUUID())).toEqual({ result: "UNKNOWN" });
    }
  });
  it("never returns a pass code to an OC", async () => {
    await addRound(db, "Entry", true);
    const p = await addPerson(db, { name: "Asha", reg: "24BCE1" });
    const seen = [
      await searchPeople(db, "asha"), await scanPass(db, p.qr_token, BY, randomUUID()),
      await markPresent(db, p.id, BY, randomUUID()),
      await registerWalkIn(db, { name: "X", regNumber: "24BCE1", email: "x@b.com" }, BY, randomUUID()),
    ];
    expect(JSON.stringify(seen)).not.toContain(p.qr_token);
    expect(seen.slice(1)).toMatchObject([{ result: "CHECKED_IN" }, { result: "ALREADY" }, { result: "EXISTS" }]);
  });
  it("shows in search who is already in, for this round only", async () => {
    await addRound(db, "Entry", true);
    const lunch = await addRound(db, "Lunch");
    const p = await addPerson(db, { name: "Asha", reg: "24BCE1" });
    await addPerson(db, { name: "Ashwin", reg: "24BCE10" });
    await markPresent(db, p.id, BY, randomUUID());
    const found = await searchPeople(db, "24bce1");
    expect(found.map((f) => [f.name, f.checkedInAt !== null])).toEqual([["Asha", true], ["Ashwin", false]]);
    await activateRound(db, lunch);
    expect((await searchPeople(db, "24bce1"))[0].checkedInAt).toBeNull();
    expect(await searchPeople(db, "a")).toEqual([]);
  });
});

describe("reports", () => {
  it("keeps the dashboard, logs and export in agreement", async () => {
    const entry = await addRound(db, "Entry", true);
    const lunch = await addRound(db, "Lunch");
    const people = [await addPerson(db, { name: "=Evil()", reg: "R1" }), await addPerson(db), await addPerson(db, { status: "SENT" })];
    for (const p of people) await scanPass(db, p.qr_token, BY, randomUUID());
    await activateRound(db, lunch);
    await markPresent(db, people[0].id, "admin@example.com", randomUUID());
    await db.query("update attendance_logs set checked_in_at = '2026-12-31T20:00:00Z' where round_id = $1", [lunch]);

    expect(await dashboard(db)).toMatchObject({ registered: 3, round: "Lunch", checkedIn: 1, pendingEmails: 2, failedEmails: 0, openQueries: 0 });
    expect((await dashboard(db)).feed[0]).toMatchObject({ regNumber: "R1", round: "Lunch", by: "admin@example.com", method: "MANUAL" });
    expect((await listLogs(db, {})).total).toBe(4);
    expect((await listLogs(db, { roundId: entry })).total).toBe(3);
    expect((await listLogs(db, { q: "admin@" })).total).toBe(1);

    const lines = (await exportCheckIns(db)).trim().split("\r\n");
    expect(lines).toHaveLength(5);
    expect(lines[4]).toContain("'=Evil(),R1,");
    expect(lines[4]).toContain("Lunch,2027-01-01 01:30:00,Manual Search,admin@example.com"); // shown in Indian time
  });
  it("exports more than 1,000 rows and still works when empty", async () => {
    expect((await exportCheckIns(db)).trim().split("\r\n")).toHaveLength(1);
    expect(await dashboard(db)).toMatchObject({ registered: 0, round: null, checkedIn: 0, feed: [] });
    const round = await addRound(db, "Entry", true);
    await db.query("insert into participants (name, reg_number, email) select 'P', 'R' || n, 'p@b.com' from generate_series(1, 1500) n");
    await db.query("insert into attendance_logs (participant_id, round_id, scanned_by, method) select id, $1, 'x', 'SCAN' from participants", [round]);
    expect((await exportCheckIns(db)).trim().split("\r\n")).toHaveLength(1501);
    expect(await resetEvent(db, { resetEmails: false, newEvent: true })).toEqual({ result: "DONE", checkIns: 1500, participants: 1500 });
  });
});

describe("team", () => {
  it("adds, changes and removes people, and always shows the fixed admins", async () => {
    vi.stubEnv("INITIAL_ADMIN_EMAILS", "boss@example.com");
    await setTeamRole(db, "x@example.com", "OC", "boss@example.com");
    await setTeamRole(db, "x@example.com", "ADMIN", "boss@example.com");
    await setTeamRole(db, "boss@example.com", "OC", "x@example.com");
    expect((await listTeam(db)).map((t) => [t.email, t.role, t.fixed])).toEqual([["boss@example.com", "ADMIN", true], ["x@example.com", "ADMIN", false]]);
    expect(await removeFromTeam(db, "x@example.com")).toBe(true);
    expect(await removeFromTeam(db, "x@example.com")).toBe(false);
  });
});

describe("students", () => {
  it("shows every pass for a shared email and nobody else's", async () => {
    const a = await addPerson(db, { name: "Asha", email: "team@b.com" });
    await addPerson(db, { name: "Ben", email: "team@b.com" });
    const other = await addPerson(db, { name: "Other" });
    await addRound(db, "Entry", true);
    await scanPass(db, a.qr_token, BY, randomUUID());
    await announce(db, "Lunch is ready", "admin@example.com");
    const home = await studentHome(db, "team@b.com");
    expect(home.passes.map((p) => [p.name, p.checkIns.map((c) => c.round)])).toEqual([["Asha", ["Entry"]], ["Ben", []]]);
    expect(home.announcements[0].message).toBe("Lunch is ready");
    expect(JSON.stringify(home)).not.toContain(other.qr_token);
    expect(JSON.stringify(home)).not.toContain("admin@example.com");
  });

  it("takes questions, five at a time, and hides who answered", async () => {
    await addPerson(db, { name: "Asha", email: "a@b.com" });
    for (let i = 0; i < 5; i++) expect(await askQuestion(db, "a@b.com", "GENERAL", `Q${i}`)).toBe(true);
    expect(await askQuestion(db, "a@b.com", "GENERAL", "Q6")).toBe(false);
    const [first] = (await listQueries(db)).queries;
    expect(first).toMatchObject({ name: "Asha", status: "OPEN", message: "Q0" });
    expect(await answerQuery(db, first.id, { status: "RESOLVED", response: " Done " }, "admin@b.com")).toEqual({ email: "a@b.com", newlyResolved: true });
    expect(await answerQuery(db, first.id, { status: "RESOLVED", response: "Done!" }, "admin@b.com")).toMatchObject({ newlyResolved: false });
    expect((await listQueries(db)).counts).toEqual({ OPEN: 4, RESOLVED: 1 });
    const mine = await myQuestions(db, "a@b.com");
    expect(mine.find((q) => q.id === first.id)).toMatchObject({ response: "Done!", status: "RESOLVED" });
    expect(JSON.stringify(mine)).not.toContain("admin@b.com");
    expect(await askQuestion(db, "a@b.com", "GENERAL", "Q6")).toBe(true);
  });
});

describe("push alerts", () => {
  const device = (n: number) => ({ endpoint: `https://fcm.googleapis.com/fcm/send/${n}`, keys: { p256dh: "k", auth: "a" } });
  const devices = async () => (await db.query<{ endpoint: string }>("select endpoint from push_subscriptions order by endpoint")).map((d) => d.endpoint.split("/").pop());
  beforeEach(() => {
    vi.stubEnv("VAPID_PUBLIC_KEY", "x");
    vi.stubEnv("VAPID_PRIVATE_KEY", "x");
    vi.stubEnv("ENABLE_STUDENT_DASHBOARD", "true");
  });

  it("accepts only real push services", () => {
    for (const ok of ["https://fcm.googleapis.com/fcm/send/x", "https://web.push.apple.com/x", "https://updates.push.services.mozilla.com/wpush/v2/x", "https://db5p.notify.windows.com/w/?token=x"])
      expect(isPushEndpoint(ok), ok).toBe(true);
    for (const bad of ["http://fcm.googleapis.com/x", "https://localhost/x", "https://169.254.169.254/latest", "https://evilpush.apple.com.evil.test/", "https://fcm.googleapis.com:8443/x", "https://fcm.googleapis.com@evil.test/", "nope"])
      expect(isPushEndpoint(bad), bad).toBe(false);
  });

  it("reaches one person or everyone, and forgets expired devices", async () => {
    await saveDevice(db, "a@b.com", device(1));
    await saveDevice(db, "b@b.com", device(2));
    const send = vi.fn(async (s: { endpoint: string }) => { if (s.endpoint.endsWith("2")) throw Object.assign(new Error(), { statusCode: 410 }); });
    expect(await alertDevices(db, "a@b.com", { title: "Hi", body: "x" }, send)).toEqual({ delivered: 1, removed: 0, failed: 0 });
    expect(await alertDevices(db, null, { title: "Hi", body: "x" }, send)).toEqual({ delivered: 1, removed: 1, failed: 0 });
    expect(await devices()).toEqual(["1"]);
  });

  it("never throws, and stays quiet when the dashboard is off", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    await saveDevice(db, "a@b.com", device(1));
    const broken = async () => { throw new Error("network"); };
    expect(await alertDevices(db, null, { title: "", body: "" }, broken)).toMatchObject({ failed: 1 });
    expect(await alertDevices({ query: async () => { throw new Error("db"); } }, null, { title: "", body: "" }, broken)).toMatchObject({ delivered: 0 });
    vi.stubEnv("ENABLE_STUDENT_DASHBOARD", "false");
    const send = vi.fn();
    await alertDevices(db, null, { title: "", body: "" }, send);
    expect(send).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });

  it("keeps a person's five newest devices, and moves a shared phone to whoever signed in last", async () => {
    for (let i = 1; i <= 6; i++) await saveDevice(db, "a@b.com", device(i));
    expect(await devices()).toEqual(["2", "3", "4", "5", "6"]);
    await saveDevice(db, "b@b.com", device(6));
    expect(await db.query("select email from push_subscriptions where endpoint like '%/6'")).toEqual([{ email: "b@b.com" }]);
  });
});
