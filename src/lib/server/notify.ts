import { after } from "next/server";
import type { CheckInResult, WalkInResult } from "./checkin";
import type { Db } from "./db";
import { alertDevices } from "./push";

/** Tells the student they're in, once the check-in is saved and the scanner has its answer. */
export function alertAfterCheckIn(db: Db, result: CheckInResult | WalkInResult) {
  if (result.result !== "CHECKED_IN") return;
  after(async () => {
    const [person] = await db.query<{ email: string }>("select email from participants where id = $1", [result.participantId]);
    if (person) await alertDevices(db, person.email, { title: "You're checked in!", body: `${result.name}, ${result.round}` });
  });
}
