import { toCsv } from "@/lib/csv/write";
import type { Db } from "./db";
import { likeText } from "./participants";

export type LogRow = { id: string; name: string; regNumber: string; round: string; at: string; by: string; method: "SCAN" | "MANUAL" | "WALK_IN" };

const LOG_COLUMNS = `l.id::text, p.name, p.reg_number as "regNumber", r.name as round, l.checked_in_at as at, l.scanned_by as by, l.method`;
const LOG_TABLES = "attendance_logs l join participants p on p.id = l.participant_id join rounds r on r.id = l.round_id";

export async function dashboard(db: Db) {
  const [stats] = await db.query<{
    eventName: string; registered: number; pendingEmails: number; failedEmails: number; openQueries: number;
    round: string | null; checkedIn: number; pausedReason: string | null;
  }>(
    `select s.event_name as "eventName", s.paused_reason as "pausedReason",
            (select count(*)::int from participants) as registered,
            (select count(*)::int from participants where email_status in ('PENDING', 'QUEUED')) as "pendingEmails",
            (select count(*)::int from participants where email_status = 'FAILED') as "failedEmails",
            (select count(*)::int from support_queries where status <> 'RESOLVED') as "openQueries",
            r.name as round,
            (select count(*)::int from attendance_logs l where l.round_id = r.id) as "checkedIn"
       from app_state s left join rounds r on r.is_active`,
  );
  const feed = await db.query<LogRow>(`select ${LOG_COLUMNS} from ${LOG_TABLES} order by l.id desc limit 15`);
  return { ...stats, feed };
}

export const LOG_PAGE = 50;

export async function listLogs(db: Db, filter: { q?: string; roundId?: string; page?: number }) {
  const page = Math.max(1, filter.page ?? 1);
  const rows = await db.query<LogRow & { total: number }>(
    `select ${LOG_COLUMNS}, count(*) over ()::int as total from ${LOG_TABLES}
      where ($1::uuid is null or l.round_id = $1)
        and ($2::text is null or p.name ilike $2 or p.reg_number ilike $2 or l.scanned_by ilike $2)
      order by l.id desc limit $3 offset $4`,
    [filter.roundId || null, filter.q?.trim() ? likeText(filter.q) : null, LOG_PAGE, (page - 1) * LOG_PAGE],
  );
  return { logs: rows.map(({ total: _, ...row }) => row), total: rows[0]?.total ?? 0, page, pageSize: LOG_PAGE };
}

const METHODS = { SCAN: "Scan", MANUAL: "Manual Search", WALK_IN: "Spot Registration" };

/** One row per check-in, oldest first. */
export async function exportCheckIns(db: Db) {
  const rows = await db.query<{ name: string; reg: string; email: string; round: string; at: string; method: keyof typeof METHODS; by: string }>(
    `select p.name, p.reg_number as reg, p.email, r.name as round,
            to_char(l.checked_in_at at time zone 'Asia/Kolkata', 'YYYY-MM-DD HH24:MI:SS') as at, l.method, l.scanned_by as by
       from ${LOG_TABLES} order by l.id`,
  );
  return toCsv(
    ["Name", "Registration Number", "Email", "Round", "Checked In At (IST)", "Method", "Scanned By"],
    rows.map((r) => [r.name, r.reg, r.email, r.round, r.at, METHODS[r.method], r.by]),
  );
}

export async function resetEvent(db: Db, options: { resetEmails: boolean; newEvent: boolean }) {
  const [row] = await db.query<{ r: { result: "DONE" | "SENDING"; checkIns?: number; participants?: number } }>("select reset_event($1, $2) as r", [options.resetEmails, options.newEvent]);
  return row.r;
}
