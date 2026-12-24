import { z } from "zod";
import { api } from "@/lib/server/api";
import { markPresent, scanPass } from "@/lib/server/checkin";
import { alertAfterCheckIn } from "@/lib/server/notify";
import { requestId } from "@/lib/server/schemas";

const Body = z.union([z.object({ code: z.string().max(2000), requestId }), z.object({ participantId: z.uuid(), requestId })]);

export const POST = api(["ADMIN", "OC"], Body, async ({ db, body, email }) => {
  const result = "code" in body ? await scanPass(db, body.code, email, body.requestId) : await markPresent(db, body.participantId, email, body.requestId);
  alertAfterCheckIn(db, result);
  return result;
});
