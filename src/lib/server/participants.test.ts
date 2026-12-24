import { beforeEach, describe, expect, it } from "vitest";
import { addPerson, addRound, testDb } from "@/test/db";
import { existingRegNumbers, importParticipants, listParticipants, requeue, updateParticipant } from "./participants";

let db: Awaited<ReturnType<typeof testDb>>;
beforeEach(async () => { db = await testDb(); });
const get = async (id: string) =>
  (await db.query<{ qr_token: string; email: string; email_status: string; name: string }>("select * from participants where id = $1", [id]))[0];

describe("importParticipants", () => {
  it("adds new people as PENDING with their own codes, and never changes existing ones", async () => {
    const people = [
      { name: "Asha", regNumber: "24BCE1", email: "a@b.com" },
      { name: "Ben", regNumber: "24BCE2", email: "b@b.com" },
    ];
    expect(await importParticipants(db, people)).toEqual({ added: 2, existing: 0 });
    const before = await db.query("select * from participants order by reg_number");
    expect(await importParticipants(db, [{ ...people[0], name: "Changed" }, { name: "Cy", regNumber: "24BCE3", email: "a@b.com" }])).toEqual({ added: 1, existing: 1 });
    expect((await db.query("select * from participants order by reg_number")).slice(0, 2)).toEqual(before);
    const codes = await db.query<{ qr_token: string; email_status: string }>("select qr_token, email_status from participants");
    expect(new Set(codes.map((c) => c.qr_token)).size).toBe(3);
    for (const c of codes) {
      expect(c.qr_token).toMatch(/^[0-9a-f-]{14}4/); // version 4
      expect(c.email_status).toBe("PENDING");
    }
    expect(await existingRegNumbers(db, ["24BCE1", "NEW"])).toEqual(["24BCE1"]);
  });

  it("handles 3,000 people and pages through all of them", async () => {
    const people = Array.from({ length: 3000 }, (_, i) => ({ name: `P${i}`, regNumber: `R${i}`, email: `p${i}@b.com` }));
    expect((await importParticipants(db, people)).added).toBe(3000);
    const last = await listParticipants(db, { page: 60 });
    expect(last.total).toBe(3000);
    expect(last.people).toHaveLength(50);
  });
});

describe("listParticipants", () => {
  it("searches name, registration number and email, treating % as an ordinary character", async () => {
    await addPerson(db, { name: "Asha Rao", reg: "24BCE1", email: "asha@b.com" });
    await addPerson(db, { name: "Ben 100%", reg: "24MEC2", email: "ben@b.com", status: "FAILED" });
    const names = async (q: string) => (await listParticipants(db, { q })).people.map((p) => p.name);
    expect(await names("rao")).toEqual(["Asha Rao"]);
    expect(await names("24mec")).toEqual(["Ben 100%"]);
    expect(await names("asha@")).toEqual(["Asha Rao"]);
    expect(await names("%")).toEqual(["Ben 100%"]);
    expect((await listParticipants(db, { status: "FAILED" })).total).toBe(1);
  });
  it("never includes the pass code", async () => {
    const p = await addPerson(db);
    await addRound(db, "Entry");
    expect(JSON.stringify(await listParticipants(db, {}))).not.toContain(p.qr_token);
  });
});

describe("updateParticipant", () => {
  it("cancels the old pass when it had already gone to the wrong address", async () => {
    const p = await addPerson(db, { status: "SENT", email: "typo@b.com" });
    expect(await updateParticipant(db, p.id, { name: "Asha", email: "right@b.com" })).toEqual({ emailStatus: "PENDING", replacedPass: true });
    const after = await get(p.id);
    expect(after.qr_token).not.toBe(p.qr_token);
    expect(after.email).toBe("right@b.com");
  });
  it("also cancels it when the email is being sent right now", async () => {
    const p = await addPerson(db, { status: "QUEUED" });
    await db.query("update participants set claimed_at = now()");
    expect(await updateParticipant(db, p.id, { name: "A", email: "new@b.com" })).toEqual({ emailStatus: "QUEUED", replacedPass: true });
  });
  it("keeps the pass when nothing was sent, or only the name changed", async () => {
    const failed = await addPerson(db, { status: "FAILED", email: "x@b.com" });
    expect(await updateParticipant(db, failed.id, { name: "A", email: "y@b.com" })).toEqual({ emailStatus: "PENDING", replacedPass: false });
    const sent = await addPerson(db, { status: "SENT", email: "z@b.com" });
    expect(await updateParticipant(db, sent.id, { name: "New Name", email: "z@b.com" })).toEqual({ emailStatus: "SENT", replacedPass: false });
    expect((await get(sent.id)).qr_token).toBe(sent.qr_token);
  });
  it("reports a missing person", async () => {
    expect(await updateParticipant(db, "00000000-0000-4000-8000-000000000000", { name: "A", email: "a@b.com" })).toBeNull();
  });
  it("requeues failed and sent passes", async () => {
    const p = await addPerson(db, { status: "FAILED" });
    expect(await requeue(db, p.id)).toBe(true);
    expect((await get(p.id)).email_status).toBe("QUEUED");
    expect(await requeue(db, p.id)).toBe(false);
  });
});
