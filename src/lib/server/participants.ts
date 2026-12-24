import type { Person } from "@/lib/person";
import type { Db } from "./db";

export const PAGE_SIZE = 50;
export const EMAIL_STATUSES = ["PENDING", "QUEUED", "SENT", "FAILED"] as const;
export type EmailStatus = (typeof EMAIL_STATUSES)[number];

export type ParticipantRow = Person & {
  id: string;
  emailStatus: EmailStatus;
  emailError: string | null;
  isWalkIn: boolean;
  checkIns: number;
};

/** For a LIKE search: treats % and _ in what someone typed as ordinary characters. */
export const likeText = (text: string) => `%${text.trim().replace(/[\\%_]/g, "\\$&")}%`;

export async function existingRegNumbers(db: Db, regNumbers: string[]) {
  const rows = await db.query<{ reg_number: string }>("select reg_number from participants where reg_number = any($1::text[])", [regNumbers]);
  return rows.map((r) => r.reg_number);
}

/** Adds new people and leaves existing ones exactly as they are, so importing twice is safe. */
export async function importParticipants(db: Db, people: Person[]) {
  const added = await db.query(
    `insert into participants (name, reg_number, email)
     select x.name, x."regNumber", x.email
       from jsonb_to_recordset($1::jsonb) as x(name text, "regNumber" text, email text)
     on conflict (reg_number) do nothing returning id`,
    [JSON.stringify(people)],
  );
  return { added: added.length, existing: people.length - added.length };
}

export async function listParticipants(db: Db, filter: { q?: string; status?: EmailStatus; page?: number }) {
  const page = Math.max(1, filter.page ?? 1);
  const rows = await db.query<ParticipantRow & { total: number }>(
    `select p.id, p.name, p.reg_number as "regNumber", p.email, p.email_status as "emailStatus",
            p.email_error as "emailError", p.is_walk_in as "isWalkIn",
            (select count(*)::int from attendance_logs l where l.participant_id = p.id) as "checkIns",
            count(*) over ()::int as total
       from participants p
      where ($1::text is null or p.name ilike $1 or p.reg_number ilike $1 or p.email ilike $1)
        and ($2::text is null or p.email_status = $2)
      order by p.name, p.reg_number limit $3 offset $4`,
    [filter.q?.trim() ? likeText(filter.q) : null, filter.status ?? null, PAGE_SIZE, (page - 1) * PAGE_SIZE],
  );
  return {
    people: rows.map(({ total: _, ...row }) => row),
    total: rows[0]?.total ?? 0,
    page,
    pageSize: PAGE_SIZE,
  };
}

/**
 * Corrects a name or email. If a pass already went (or is going) to the old address, the code is
 * replaced so whoever received it can't use it, and the new address needs a fresh email.
 */
export async function updateParticipant(db: Db, id: string, change: { name: string; email: string }) {
  const [row] = await db.query<{ emailStatus: EmailStatus; replacedPass: boolean }>(
    `with old as (select id, email, email_status, claimed_at from participants where id = $1 for update),
          plan as (select id, email <> $3 as moved,
                          email <> $3 and (email_status = 'SENT' or claimed_at is not null) as replace from old)
     update participants p
        set name = $2, email = $3,
            qr_token = case when plan.replace then gen_random_uuid() else p.qr_token end,
            email_status = case when plan.moved and p.email_status in ('SENT', 'FAILED') then 'PENDING' else p.email_status end,
            email_error = case when plan.moved then null else p.email_error end,
            attempts = case when plan.moved then 0 else p.attempts end
       from plan where p.id = plan.id
     returning p.email_status as "emailStatus", plan.replace as "replacedPass"`,
    [id, change.name, change.email],
  );
  return row ?? null;
}

export async function deleteParticipant(db: Db, id: string) {
  return (await db.query("delete from participants where id = $1 returning id", [id])).length > 0;
}

/** Puts one person's pass back in the queue: a retry after a failure, or a resend. */
export async function requeue(db: Db, id: string) {
  const rows = await db.query(
    `update participants set email_status = 'QUEUED', email_error = null, attempts = 0
      where id = $1 and email_status <> 'QUEUED' returning id`,
    [id],
  );
  return rows.length > 0;
}
