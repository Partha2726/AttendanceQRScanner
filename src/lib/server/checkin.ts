import type { Person } from "@/lib/person";
import type { Db } from "./db";
import { likeText } from "./participants";

export type CheckInDetails = { participantId: string; name: string; regNumber: string; round: string; checkedInAt: string; scannedBy: string };
export type CheckInResult =
  | ({ result: "CHECKED_IN" | "ALREADY" } & CheckInDetails)
  | { result: "UNKNOWN" | "NO_ACTIVE_ROUND" };
export type WalkInResult = CheckInResult | { result: "EXISTS"; participantId: string; name: string; regNumber: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Anything can be in a QR code, so text that isn't one of our codes is simply unknown. */
export async function scanPass(db: Db, code: string, by: string, requestId: string): Promise<CheckInResult> {
  const token = code.trim();
  if (!UUID.test(token)) return { result: "UNKNOWN" };
  const [row] = await db.query<{ r: CheckInResult }>("select check_in($1, null, $2, 'SCAN', $3) as r", [token, by, requestId]);
  return row.r;
}

export async function markPresent(db: Db, participantId: string, by: string, requestId: string): Promise<CheckInResult> {
  const [row] = await db.query<{ r: CheckInResult }>("select check_in(null, $1, $2, 'MANUAL', $3) as r", [participantId, by, requestId]);
  return row.r;
}

export async function registerWalkIn(db: Db, person: Person, by: string, requestId: string): Promise<WalkInResult> {
  const [row] = await db.query<{ r: WalkInResult }>("select register_walk_in($1, $2, $3, $4, $5) as r", [person.name, person.regNumber, person.email, by, requestId]);
  return row.r;
}

export type SearchRow = Person & { id: string; checkedInAt: string | null };

/** Manual Search. Never returns pass codes. */
export async function searchPeople(db: Db, q: string): Promise<SearchRow[]> {
  if (q.trim().length < 2) return [];
  return db.query<SearchRow>(
    `select p.id, p.name, p.reg_number as "regNumber", p.email, l.checked_in_at as "checkedInAt"
       from participants p
       left join rounds r on r.is_active
       left join attendance_logs l on l.participant_id = p.id and l.round_id = r.id
      where p.name ilike $1 or p.reg_number ilike $1 or p.email ilike $1
      order by (p.reg_number = upper($2)) desc, p.name limit 20`,
    [likeText(q), q.trim()],
  );
}

export type RoundRow = { id: string; name: string; scheduledTime: string | null; isActive: boolean; checkIns: number };

export const listRounds = (db: Db) =>
  db.query<RoundRow>(
    `select r.id, r.name, to_char(r.scheduled_time, 'HH24:MI') as "scheduledTime", r.is_active as "isActive",
            (select count(*)::int from attendance_logs l where l.round_id = r.id) as "checkIns"
       from rounds r order by r.scheduled_time nulls last, r.created_at`,
  );

export async function activeRound(db: Db): Promise<{ name: string; checkIns: number } | null> {
  const [row] = await db.query<{ name: string; checkIns: number }>(
    `select r.name, (select count(*)::int from attendance_logs l where l.round_id = r.id) as "checkIns" from rounds r where r.is_active`,
  );
  return row ?? null;
}

/** Null when a round with that name already exists. */
export async function createRound(db: Db, name: string, time: string | null) {
  const [row] = await db.query<{ id: string }>(
    "insert into rounds (name, scheduled_time) values ($1, $2::time) on conflict (lower(btrim(name))) do nothing returning id",
    [name.trim(), time],
  );
  return row?.id ?? null;
}

export async function activateRound(db: Db, id: string) {
  const [row] = await db.query<{ ok: boolean }>("select activate_round($1) as ok", [id]);
  return row.ok;
}

export async function stopRound(db: Db, id: string) {
  return (await db.query("update rounds set is_active = false where id = $1 and is_active returning id", [id])).length > 0;
}

/** The active round can't be deleted, so a stray click can't lose check-ins as they happen. */
export async function deleteRound(db: Db, id: string): Promise<"DELETED" | "ACTIVE" | "MISSING"> {
  if ((await db.query("delete from rounds where id = $1 and not is_active returning id", [id])).length) return "DELETED";
  return (await db.query("select 1 from rounds where id = $1", [id])).length ? "ACTIVE" : "MISSING";
}
