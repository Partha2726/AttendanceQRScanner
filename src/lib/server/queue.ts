import type { Db } from "./db";
import { emailMode, type Mailer, sortProblem } from "./email";

const BATCH_SIZE = 15;
const GAP_MS = 2_500;
/** Renewed before every email, so it only runs out if the batch has died. */
const LEASE_SECONDS = 120;
/** Leaves room to finish inside the route's 120-second limit. */
const BATCH_TIME_MS = 80_000;
const MAX_ATTEMPTS = 3;

const wholeNumber = (value: string | undefined, fallback: number) => {
  const n = Number(value);
  return value && Number.isInteger(n) && n >= 0 ? n : fallback;
};
export const caps = () => ({
  bulk: wholeNumber(process.env.EMAIL_DAILY_CAP, 450),
  walkIn: wholeNumber(process.env.EMAIL_WALK_IN_CAP, 490),
});

export async function queueStatus(db: Db) {
  const [row] = await db.query<{
    PENDING: number; QUEUED: number; SENT: number; FAILED: number; last24h: number;
    nextFreeAt: Date | null; pausedReason: string | null; sending: boolean; eventName: string; eventDetails: string;
  }>(
    `select count(*) filter (where email_status = 'PENDING')::int as "PENDING",
            count(*) filter (where email_status = 'QUEUED')::int as "QUEUED",
            count(*) filter (where email_status = 'SENT')::int as "SENT",
            count(*) filter (where email_status = 'FAILED')::int as "FAILED",
            (select count(*)::int from email_sends where sent_at > now() - interval '24 hours') as "last24h",
            (select min(sent_at) + interval '24 hours' from email_sends where sent_at > now() - interval '24 hours') as "nextFreeAt",
            s.paused_reason as "pausedReason", coalesce(s.batch_until > now(), false) as sending,
            s.event_name as "eventName", s.event_details as "eventDetails"
       from app_state s left join participants on true group by s.id, s.paused_reason, s.batch_until, s.event_name, s.event_details`,
  );
  return { ...row, caps: caps(), mode: emailMode() };
}

/** "Flush Queue": everyone waiting joins the queue. Returns how many. */
export async function flushQueue(db: Db) {
  return (await db.query("update participants set email_status = 'QUEUED' where email_status = 'PENDING' returning id")).length;
}

export async function retryFailed(db: Db) {
  return (await db.query("update participants set email_status = 'QUEUED', email_error = null, attempts = 0 where email_status = 'FAILED' returning id")).length;
}

export async function setPaused(db: Db, reason: string | null) {
  await db.query("update app_state set paused_reason = $1", [reason]);
}

type Person = { id: string; name: string; regNumber: string; email: string; token: string; attempts: number };
type Claim = { result: "CLAIMED"; batchId: string; people: Person[] } | { result: "PAUSED" | "BUSY" | "EMPTY" | "CAP_REACHED"; reason?: string };
export type BatchResult = { result: "SENT" | "PAUSED" | "BUSY" | "EMPTY" | "CAP_REACHED" | "TRY_LATER"; sent: number; failed: number; reason?: string };

/** Sends one batch. The admin's open tab calls this again and again until the queue is empty. */
export async function runBatch(
  db: Db,
  tools: { mailer: Mailer; render: (token: string) => Promise<Buffer>; wait?: (ms: number) => Promise<void>; now?: () => number },
): Promise<BatchResult> {
  const wait = tools.wait ?? ((ms) => new Promise((done) => setTimeout(done, ms)));
  const now = tools.now ?? Date.now;
  const started = now();
  const { bulk, walkIn } = caps();
  const [{ claim }] = await db.query<{ claim: Claim }>("select claim_email_batch($1, $2, $3, $4) as claim", [BATCH_SIZE, bulk, walkIn, LEASE_SECONDS]);
  if (claim.result !== "CLAIMED") return { result: claim.result, reason: claim.reason, sent: 0, failed: 0 };

  const [event] = await db.query<{ name: string; details: string }>("select event_name as name, event_details as details from app_state");
  let sent = 0;
  let failed = 0;
  let outcome: BatchResult["result"] = "SENT";
  let reason: string | undefined;

  try {
    for (const [i, person] of claim.people.entries()) {
      if (i > 0) {
        if (now() - started > BATCH_TIME_MS) break;
        await wait(GAP_MS);
      }
      // Stops at once if an admin paused the queue, or if another batch has taken over.
      const [state] = await db.query<{ paused_reason: string | null }>(
        `update app_state set batch_until = clock_timestamp() + make_interval(secs => $2) where batch_id = $1 returning paused_reason`,
        [claim.batchId, LEASE_SECONDS],
      );
      if (!state) break;
      if (state.paused_reason) {
        outcome = "PAUSED";
        reason = state.paused_reason;
        break;
      }
      // The details may have been edited since the batch was claimed.
      const [current] = await db.query<{ ok: boolean }>(
        "select true as ok from participants where id = $1 and email = $2 and qr_token = $3 and email_status = 'QUEUED'",
        [person.id, person.email, person.token],
      );
      if (!current) continue;

      const png = await tools.render(person.token);
      try {
        await tools.mailer.send({ to: person.email, name: person.name, regNumber: person.regNumber, eventName: event.name, eventDetails: event.details, png });
      } catch (error) {
        const problem = sortProblem(error);
        console.error("Pass email not sent:", problem.kind, (error as { code?: string }).code, (error as { responseCode?: number }).responseCode);
        if (problem.kind === "ACCOUNT") {
          await setPaused(db, problem.reason);
          outcome = "PAUSED";
          reason = problem.reason;
          break;
        }
        if (problem.kind === "OFFLINE") {
          outcome = "TRY_LATER";
          reason = problem.reason;
          break;
        }
        const giveUp = problem.kind === "ADDRESS" || person.attempts + 1 >= MAX_ATTEMPTS;
        await db.query(
          `update participants set attempts = attempts + 1, claimed_at = null,
                  email_status = case when $2 then 'FAILED' else email_status end, email_error = case when $2 then $3 end
            where id = $1 and email = $4`,
          [person.id, giveUp, problem.reason, person.email],
        );
        if (giveUp) failed += 1;
        continue;
      }
      // Gmail has accepted it, so it counts towards the limit even if the person was edited meanwhile.
      await db.query(
        `with counted as (insert into email_sends default values)
         update participants set email_status = 'SENT', email_error = null, sent_at = clock_timestamp(), claimed_at = null
          where id = $1 and email = $2 and qr_token = $3`,
        [person.id, person.email, person.token],
      );
      sent += 1;
    }
  } finally {
    await db.query(
      `with mine as (update app_state set batch_id = null, batch_until = null where batch_id = $1 returning 1)
       update participants set claimed_at = null where claimed_at is not null and exists (select 1 from mine)`,
      [claim.batchId],
    );
  }
  return { result: outcome, sent, failed, reason };
}
