import { writeFileSync } from "node:fs";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { AxeBuilder } from "@axe-core/playwright";
import { type BrowserContext, expect, type Page } from "@playwright/test";
import { createCanvas, loadImage } from "canvas";
import { Pool } from "pg";
import { renderPassPng } from "../src/lib/qr/render-server";
import { SUPABASE_CA } from "../src/lib/server/supabase-ca";

// These tests erase everything, so they must never run against a real event.
const { SUPABASE_URL, SUPABASE_TEST_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_TEST_SECRET_KEY, DATABASE_URL } = process.env;
const ref = SUPABASE_TEST_URL && new URL(SUPABASE_TEST_URL).hostname.split(".")[0];
if (!ref || SUPABASE_URL !== SUPABASE_TEST_URL || !DATABASE_URL?.includes(ref)) throw new Error("Browser tests only run against the attendance-test project. Check .env.local.");

const pool = new Pool({ connectionString: DATABASE_URL, max: 3, ssl: { ca: SUPABASE_CA } });
export const sql = async <T = Record<string, unknown>>(text: string, params: unknown[] = []) => (await pool.query(text, params)).rows as T[];

export const PEOPLE = {
  admin: "e2e.boss@example.com", oc: "e2e.oc@example.com", oc2: "e2e.oc2@example.com", student: "e2e.student@example.com", stranger: "e2e.stranger@example.com",
} as const;
export type Who = keyof typeof PEOPLE;

export async function emptyDatabase() {
  await sql("select reset_event(true, true)").catch(() => {});
  await sql("update app_state set batch_until = null, batch_id = null, paused_reason = null");
  await sql("select reset_event(true, true)");
  await sql("truncate email_sends, staff");
  await sql("insert into staff (email, role) values ($1, 'OC'), ($2, 'OC')", [PEOPLE.oc, PEOPLE.oc2]);
}

const PASSWORD = `e2e-${SUPABASE_TEST_SECRET_KEY!.slice(-16)}`;

/** Creates a pretend Google account in the test project and gives this browser its real sign-in cookies. */
export async function signIn(context: BrowserContext, who: Who) {
  const admin = createClient(SUPABASE_TEST_URL!, SUPABASE_TEST_SECRET_KEY!, { auth: { persistSession: false } });
  const made = await admin.auth.admin.createUser({ email: PEOPLE[who], password: PASSWORD, email_confirm: true, app_metadata: { provider: "google", providers: ["google"] } });
  if (made.error && made.error.code !== "email_exists") throw made.error;
  const jar: { name: string; value: string }[] = [];
  const client = createServerClient(SUPABASE_URL!, SUPABASE_PUBLISHABLE_KEY!, { cookies: { getAll: () => jar, setAll: (list) => { jar.push(...list.map(({ name, value }) => ({ name, value }))); } } });
  const { error } = await client.auth.signInWithPassword({ email: PEOPLE[who], password: PASSWORD });
  if (error) throw error;
  await context.addCookies(jar.filter((c) => c.value).map((c) => ({ ...c, domain: "localhost", path: "/", httpOnly: true, sameSite: "Lax" as const })));
}

export async function addPerson(name: string, reg: string, email = `${reg.toLowerCase()}@example.com`) {
  const [row] = await sql<{ id: string; qr_token: string }>("insert into participants (name, reg_number, email) values ($1, $2, $3) returning id, qr_token", [name, reg, email]);
  return { id: row.id, token: row.qr_token };
}
export async function startRound(name: string) {
  const [row] = await sql<{ id: string }>("insert into rounds (name) values ($1) returning id", [name]);
  await sql("select activate_round($1)", [row.id]);
  return row.id;
}

/** Writes a video for Chrome's fake camera. Each scene shows a pass (or nothing) for some seconds; the video loops. */
export async function cameraVideo(path: string, scenes: { token?: string; seconds: number }[], { w = 640, h = 480, size = 300 } = {}) {
  const fps = 10;
  const parts: Buffer[] = [Buffer.from(`YUV4MPEG2 W${w} H${h} F${fps}:1 Ip A1:1 C420jpeg\n`)];
  for (const { token, seconds } of scenes) {
    const canvas = createCanvas(w, h);
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#39424e";
    ctx.fillRect(0, 0, w, h);
    if (token) {
      ctx.fillStyle = "#fff";
      const [x, y] = [(w - size) / 2, (h - size) / 2];
      ctx.fillRect(x - 20, y - 20, size + 40, size + 40);
      ctx.drawImage(await loadImage(await renderPassPng(token)), x, y, size, size);
    }
    const { data } = ctx.getImageData(0, 0, w, h);
    const luma = Buffer.alloc(w * h);
    for (let i = 0; i < luma.length; i++) luma[i] = Math.round(0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2]);
    const frame = Buffer.concat([Buffer.from("FRAME\n"), luma, Buffer.alloc((w * h) / 2, 128)]);
    for (let i = 0; i < seconds * fps; i++) parts.push(frame);
  }
  writeFileSync(path, Buffer.concat(parts));
}

/** Automatic WCAG 2.2 AA checks, plus the design rule that nothing scrolls sideways. */
export async function checkScreen(page: Page, name: string) {
  await page.evaluate(() => Promise.allSettled(document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity).map((a) => a.finished)));
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`), name).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${name} scrolls sideways`).toBeLessThanOrEqual(0);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true });
}
