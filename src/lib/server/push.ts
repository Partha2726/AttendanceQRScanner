import * as webpush from "web-push";
import type { Db } from "./db";
import { studentDashboardOn } from "./roles";

export type Alert = { title: string; body: string };
type Subscription = { endpoint: string; keys: { p256dh: string; auth: string } };
type Sender = (subscription: Subscription, payload: string) => Promise<unknown>;

/** Only real browser push services, so a made-up address can't make our server call somewhere else. */
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /(^|\.)push\.apple\.com$/, /(^|\.)notify\.windows\.com$/];
export function isPushEndpoint(endpoint: string) {
  if (!URL.canParse(endpoint)) return false;
  const url = new URL(endpoint);
  return url.protocol === "https:" && !url.port && !url.username && PUSH_HOSTS.some((h) => h.test(url.hostname));
}

export const pushReady = () => Boolean(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);

const MAX_DEVICES = 5;

export async function saveDevice(db: Db, email: string, sub: Subscription) {
  await db.query(
    `insert into push_subscriptions (endpoint, email, p256dh, auth) values ($1, $2, $3, $4)
     on conflict (endpoint) do update set email = excluded.email, p256dh = excluded.p256dh, auth = excluded.auth, created_at = now()`,
    [sub.endpoint, email, sub.keys.p256dh, sub.keys.auth],
  );
  await db.query(
    `delete from push_subscriptions where endpoint in
       (select endpoint from push_subscriptions where email = $1 order by created_at desc offset $2)`,
    [email, MAX_DEVICES],
  );
}

export async function forgetDevice(db: Db, email: string, endpoint: string) {
  await db.query("delete from push_subscriptions where email = $1 and endpoint = $2", [email, endpoint]);
}

const sendWithVapid: Sender = (subscription, payload) =>
  webpush.sendNotification(subscription, payload, {
    TTL: 3600,
    timeout: 8_000,
    vapidDetails: {
      subject: process.env.APP_URL || "https://nexus.runs-on.dev",
      publicKey: process.env.VAPID_PUBLIC_KEY!,
      privateKey: process.env.VAPID_PRIVATE_KEY!,
    },
  });

/**
 * Sends an alert to one person's devices, or to everyone's when email is null. Call it only after
 * the real work is saved: it never throws, so a push problem can't undo or block a check-in.
 */
export async function alertDevices(db: Db, email: string | null, alert: Alert, send: Sender = sendWithVapid) {
  const outcome = { delivered: 0, removed: 0, failed: 0 };
  if (!pushReady() || !studentDashboardOn()) return outcome;
  try {
    const devices = await db.query<{ endpoint: string; p256dh: string; auth: string }>(
      "select endpoint, p256dh, auth from push_subscriptions where ($1::text is null or email = $1)",
      [email],
    );
    const payload = JSON.stringify(alert);
    const expired: string[] = [];
    for (let i = 0; i < devices.length; i += 25) {
      await Promise.all(
        devices.slice(i, i + 25).map(async (d) => {
          try {
            await send({ endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } }, payload);
            outcome.delivered += 1;
          } catch (error) {
            const status = (error as { statusCode?: number }).statusCode;
            if (status === 404 || status === 410) expired.push(d.endpoint);
            else outcome.failed += 1;
          }
        }),
      );
    }
    if (expired.length) await db.query("delete from push_subscriptions where endpoint = any($1::text[])", [expired]);
    outcome.removed = expired.length;
  } catch (error) {
    console.error("Push alerts failed", error);
  }
  if (outcome.failed) console.error(`Push: ${outcome.failed} of ${outcome.failed + outcome.delivered} alerts failed`);
  return outcome;
}
