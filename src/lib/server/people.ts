import type { Db } from "./db";
import { fixedAdmins } from "./roles";

// ---- Team -------------------------------------------------------------------------------------

export type TeamRow = { email: string; role: "ADMIN" | "OC"; addedBy: string | null; fixed: boolean };

export async function listTeam(db: Db): Promise<TeamRow[]> {
  const fixed = fixedAdmins();
  const added = await db.query<{ email: string; role: "ADMIN" | "OC"; addedBy: string | null }>(
    `select email, role, added_by as "addedBy" from staff order by role, email`,
  );
  return [
    ...fixed.map((email) => ({ email, role: "ADMIN" as const, addedBy: null, fixed: true })),
    ...added.filter((s) => !fixed.includes(s.email)).map((s) => ({ ...s, fixed: false })),
  ];
}

export async function setTeamRole(db: Db, email: string, role: "ADMIN" | "OC", by: string) {
  await db.query(
    "insert into staff (email, role, added_by) values ($1, $2, $3) on conflict (email) do update set role = excluded.role, added_by = excluded.added_by",
    [email, role, by],
  );
}

export async function removeFromTeam(db: Db, email: string) {
  return (await db.query("delete from staff where email = $1 returning email", [email])).length > 0;
}

// ---- Student passes ----------------------------------------------------------------------------

export type StudentPass = { name: string; regNumber: string; token: string; checkIns: { round: string; at: string }[] };

/** One email can cover several people, such as a team leader who registered everyone. */
export async function studentHome(db: Db, email: string) {
  const passes = await db.query<StudentPass>(
    `select p.name, p.reg_number as "regNumber", p.qr_token as token,
            coalesce((select jsonb_agg(jsonb_build_object('round', r.name, 'at', l.checked_in_at) order by l.id)
                        from attendance_logs l join rounds r on r.id = l.round_id where l.participant_id = p.id), '[]') as "checkIns"
       from participants p where p.email = $1 order by p.name`,
    [email],
  );
  const [event] = await db.query<{ name: string; details: string }>("select event_name as name, event_details as details from app_state");
  const announcements = await db.query<{ id: string; message: string; at: string }>("select id::text, message, created_at as at from announcements order by id desc limit 5");
  return { event, passes, announcements };
}

// ---- Support desk -------------------------------------------------------------------------------

export const CATEGORIES = ["LOGISTICS", "ATTENDANCE_ERROR", "GENERAL"] as const;
export const QUERY_STATUSES = ["OPEN", "IN_PROGRESS", "RESOLVED"] as const;
export type QueryStatus = (typeof QUERY_STATUSES)[number];
export type SupportQuery = {
  id: string; email: string; name: string; category: (typeof CATEGORIES)[number]; message: string;
  status: QueryStatus; response: string | null; respondedBy: string | null; createdAt: string; updatedAt: string;
};
const QUERY_COLUMNS = `id::text, email, name, category, message, status, response, responded_by as "respondedBy", created_at as "createdAt", updated_at as "updatedAt"`;
export const MAX_OPEN_QUERIES = 5;

/** False when the student already has five questions waiting. */
export async function askQuestion(db: Db, email: string, category: string, message: string) {
  const rows = await db.query(
    `insert into support_queries (email, name, category, message)
     select $1, (select name from participants where email = $1 order by created_at limit 1), $2, $3
      where (select count(*) from support_queries where email = $1 and status <> 'RESOLVED') < $4 returning id`,
    [email, category, message, MAX_OPEN_QUERIES],
  );
  return rows.length > 0;
}

export const myQuestions = (db: Db, email: string) =>
  db.query<Omit<SupportQuery, "respondedBy">>(
    `select id::text, email, name, category, message, status, response, created_at as "createdAt", updated_at as "updatedAt"
       from support_queries where email = $1 order by id desc limit 20`,
    [email],
  );

export async function listQueries(db: Db, status?: QueryStatus) {
  const queries = await db.query<SupportQuery>(
    `select ${QUERY_COLUMNS} from support_queries where ($1::text is null or status = $1)
      order by (status = 'RESOLVED'), id limit 200`,
    [status ?? null],
  );
  const counts = await db.query<{ status: QueryStatus; n: number }>("select status, count(*)::int as n from support_queries group by status");
  return { queries, counts: Object.fromEntries(counts.map((c) => [c.status, c.n])) as Partial<Record<QueryStatus, number>> };
}

export async function answerQuery(db: Db, id: string, change: { status: QueryStatus; response: string }, by: string) {
  const [row] = await db.query<{ email: string; newlyResolved: boolean }>(
    `with old as (select id, status from support_queries where id = $1 for update)
     update support_queries q set status = $2, response = nullif(btrim($3), ''), responded_by = $4, updated_at = now()
       from old where q.id = old.id returning q.email, (old.status <> 'RESOLVED' and q.status = 'RESOLVED') as "newlyResolved"`,
    [id, change.status, change.response, by],
  );
  return row ?? null;
}

// ---- Announcements ------------------------------------------------------------------------------

export async function announce(db: Db, message: string, by: string) {
  await db.query("insert into announcements (message, sent_by) values ($1, $2)", [message, by]);
}

export const listAnnouncements = (db: Db) =>
  db.query<{ id: string; message: string; by: string; at: string }>("select id::text, message, sent_by as by, created_at as at from announcements order by id desc limit 20");
