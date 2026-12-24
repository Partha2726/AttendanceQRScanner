import { z } from "zod";
import { api } from "@/lib/server/api";
import { registerWalkIn } from "@/lib/server/checkin";
import { alertAfterCheckIn } from "@/lib/server/notify";
import { person, requestId } from "@/lib/server/schemas";

export const POST = api(["ADMIN", "OC"], z.object({ person, requestId }), async ({ db, body, email }) => {
  const result = await registerWalkIn(db, body.person, email, body.requestId);
  alertAfterCheckIn(db, result);
  return result;
});
