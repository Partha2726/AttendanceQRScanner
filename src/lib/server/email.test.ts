import type { AddressInfo } from "node:net";
import jsQR from "jsqr";
import { createCanvas, loadImage } from "canvas";
import PostalMime from "postal-mime";
import { SMTPServer } from "smtp-server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderPassPng } from "@/lib/qr/render-server";
import { addPerson, testDb } from "@/test/db";
import { type Mailer, smtpMailer, sortProblem } from "./email";
import { flushQueue, queueStatus, retryFailed, runBatch, setPaused } from "./queue";

let db: Awaited<ReturnType<typeof testDb>>;
let server: SMTPServer | undefined;
let mailer: Mailer | undefined;
beforeEach(async () => {
  db = await testDb();
  await db.query("update app_state set event_name = 'Hack & Tell', event_details = 'Sat, 9 AM'");
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(async () => {
  mailer?.close();
  await new Promise<void>((done) => (server ? server.close(() => done()) : done()));
  server = mailer = undefined;
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const refuse = (code: number, text: string) => Object.assign(new Error(text), { responseCode: code });

/** A real mail server on this computer that answers the way Gmail does. */
async function gmail(rules: { login?: Error; to?: (address: string) => Error | undefined; data?: Error } = {}) {
  const inbox: string[] = [];
  server = new SMTPServer({
    authOptional: true, disabledCommands: ["STARTTLS"], allowInsecureAuth: true, logger: false,
    onAuth: (auth, _, done) => (rules.login ? done(rules.login) : done(null, { user: auth.username })),
    onRcptTo: (address, _, done) => done(rules.to?.(address.address)),
    onData: (stream, _, done) => {
      const chunks: Buffer[] = [];
      stream.on("data", (c: Buffer) => chunks.push(c));
      stream.on("end", () => {
        if (rules.data) return done(rules.data);
        inbox.push(Buffer.concat(chunks).toString());
        done();
      });
    },
  });
  server.on("error", () => {});
  await new Promise<void>((done) => server!.listen(0, "127.0.0.1", done));
  const { port } = server.server.address() as AddressInfo;
  mailer = smtpMailer({ host: "127.0.0.1", port, secure: false, user: "club@example.com", pass: "x" });
  return inbox;
}

const waits: number[] = [];
const run = (over: Partial<Parameters<typeof runBatch>[1]> = {}) => {
  waits.length = 0;
  return runBatch(db, { mailer: mailer!, render: async () => Buffer.from("png"), wait: async (ms) => { waits.push(ms); }, ...over });
};
const statuses = async () =>
  Object.fromEntries((await db.query<{ email: string; s: string }>("select email, email_status as s from participants")).map((r) => [r.email, r.s]));

describe("pass email", () => {
  it("arrives with the event, the person's details and a pass that scans", async () => {
    const inbox = await gmail();
    const p = await addPerson(db, { name: "Zoë <b>O'Neil</b>", reg: "24BCE1", email: "zoe@example.com", status: "QUEUED" });
    expect(await run({ render: renderPassPng })).toEqual({ result: "SENT", sent: 1, failed: 0, reason: undefined });

    const mail = await PostalMime.parse(inbox[0]);
    expect(mail.subject).toBe("Your pass for Hack & Tell");
    expect(mail.from).toMatchObject({ name: "Nexus", address: "club@example.com" });
    expect(mail.to?.[0].address).toBe("zoe@example.com");
    expect(mail.html).toContain("Zoë &lt;b&gt;O&#39;Neil&lt;/b&gt;");
    expect(mail.html).toContain("Hack &amp; Tell");
    expect(mail.html).toContain('src="cid:pass"');
    expect(mail.text).toContain("24BCE1");
    expect(mail.html).not.toContain(p.qr_token);

    const [pass] = mail.attachments;
    expect(pass).toMatchObject({ contentId: "<pass>", disposition: "inline", mimeType: "image/png" });
    const image = await loadImage(Buffer.from(pass.content as ArrayBuffer));
    const canvas = createCanvas(300, 300);
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, 300, 300);
    ctx.drawImage(image, 0, 0, 300, 300); // the size it is shown at in the email
    expect(jsQR(ctx.getImageData(0, 0, 300, 300).data as unknown as Uint8ClampedArray, 300, 300)?.data).toBe(p.qr_token);
  });
});

describe("runBatch", () => {
  const queue = async (...emails: string[]) => { for (const email of emails) await addPerson(db, { email, status: "QUEUED" }); };

  it("sends 15 at a time with 2.5 seconds between emails", async () => {
    const inbox = await gmail();
    await queue(...Array.from({ length: 17 }, (_, i) => `p${i}@example.com`));
    expect(await run()).toMatchObject({ result: "SENT", sent: 15 });
    expect(waits).toEqual(Array(14).fill(2500));
    expect(await run()).toMatchObject({ sent: 2 });
    expect(await run()).toMatchObject({ result: "EMPTY", sent: 0 });
    expect(inbox).toHaveLength(17);
    expect(await queueStatus(db)).toMatchObject({ SENT: 17, QUEUED: 0, last24h: 17, sending: false });
  });

  it("marks a bad address FAILED, carries on, and can retry", async () => {
    const inbox = await gmail({ to: (a) => (a.startsWith("bad") ? refuse(550, "5.1.1 The email account that you tried to reach does not exist") : undefined) });
    await queue("bad@example.com", "good@example.com");
    expect(await run()).toMatchObject({ result: "SENT", sent: 1, failed: 1 });
    expect(await statuses()).toEqual({ "bad@example.com": "FAILED", "good@example.com": "SENT" });
    expect(inbox).toHaveLength(1);
    expect(await retryFailed(db)).toBe(1);
    expect((await statuses())["bad@example.com"]).toBe("QUEUED");
  });

  it.each([
    ["a refused sign-in", { login: refuse(535, "5.7.8 Username and Password not accepted") }, /App Password/],
    ["the daily limit", { data: refuse(550, "5.4.5 Daily user sending limit exceeded") }, /24 hours/],
    ["the daily limit, reported early", { to: () => refuse(550, "5.4.5 Daily user sending limit exceeded") }, /24 hours/],
    ["a blocked message", { data: refuse(550, "5.7.1 likely unsolicited mail") }, /notice from Google/],
  ])("pauses everything and fails nobody on %s", async (_, rules, reason) => {
    await gmail(rules);
    await queue("a@example.com", "b@example.com");
    expect((await run()).result).toBe("PAUSED");
    const status = await queueStatus(db);
    expect(status).toMatchObject({ QUEUED: 2, FAILED: 0, last24h: 0, sending: false });
    expect(status.pausedReason).toMatch(reason);
    expect((await run()).result).toBe("PAUSED");
    await setPaused(db, null);
    expect((await queueStatus(db)).pausedReason).toBeNull();
  });

  it("gives up on one person after three 'try later' answers", async () => {
    await gmail({ to: () => refuse(450, "4.2.1 try again later") });
    await queue("slow@example.com");
    await run();
    await run();
    expect(await statuses()).toEqual({ "slow@example.com": "QUEUED" });
    expect(await run()).toMatchObject({ failed: 1 });
    expect(await statuses()).toEqual({ "slow@example.com": "FAILED" });
  });

  it("blames nobody when Gmail can't be reached", async () => {
    mailer = smtpMailer({ host: "127.0.0.1", port: 1, secure: false, user: "a@b.com", pass: "x" });
    await queue("a@example.com");
    for (let i = 0; i < 4; i++) expect((await run()).result).toBe("TRY_LATER");
    expect(await statuses()).toEqual({ "a@example.com": "QUEUED" });
  });

  it("stops part-way when an admin pauses, and resumes without skipping or repeating anyone", async () => {
    const inbox = await gmail();
    await queue("a@example.com", "b@example.com", "c@example.com");
    const paused = await run({ wait: async () => setPaused(db, "Paused by an admin.") });
    expect(paused).toMatchObject({ result: "PAUSED", sent: 1, reason: "Paused by an admin." });
    await setPaused(db, null);
    expect(await run()).toMatchObject({ sent: 2 });
    const to = await Promise.all(inbox.map(async (raw) => (await PostalMime.parse(raw)).to?.[0].address));
    expect(to.sort()).toEqual(["a@example.com", "b@example.com", "c@example.com"]);
  });

  it("skips someone whose email changed while they were waiting in the batch", async () => {
    const inbox = await gmail();
    await queue("a@example.com", "old@example.com");
    await run({ wait: async () => { await db.query("update participants set email = 'new@example.com', qr_token = gen_random_uuid() where email = 'old@example.com'"); } });
    expect(inbox).toHaveLength(1);
    expect((await statuses())["new@example.com"]).toBe("QUEUED");
  });

  it("stops before it runs out of time", async () => {
    await gmail();
    await queue("a@example.com", "b@example.com", "c@example.com");
    let clock = 0;
    expect(await run({ now: () => (clock += 50_000) })).toMatchObject({ sent: 2 });
    expect(await queueStatus(db)).toMatchObject({ QUEUED: 1, sending: false });
  });

  it("respects the daily cap from the settings", async () => {
    vi.stubEnv("EMAIL_DAILY_CAP", "1");
    await gmail();
    await addPerson(db);
    await addPerson(db);
    expect(await flushQueue(db)).toBe(2);
    expect(await run()).toMatchObject({ sent: 1 });
    expect(await run()).toMatchObject({ result: "CAP_REACHED" });
  });
});

describe("sortProblem", () => {
  it("pauses rather than guessing when an error is unfamiliar", () => {
    expect(sortProblem(new Error("???")).kind).toBe("ACCOUNT");
    expect(sortProblem(Object.assign(new Error("x"), { code: "EENVELOPE" })).kind).toBe("ADDRESS");
  });
});
