import { z } from "zod";
import { api, ApiError } from "@/lib/server/api";
import { resetEvent } from "@/lib/server/reports";

const Body = z.object({ confirm: z.literal("RESET", "Type RESET to confirm."), resetEmails: z.boolean(), newEvent: z.boolean() });

export const POST = api(["ADMIN"], Body, async ({ db, body, email }) => {
  const result = await resetEvent(db, body);
  if (result.result === "SENDING") throw new ApiError(409, "Passes are being sent right now. Pause the queue, wait a few seconds, then try again.");
  console.info(`Reset by ${email}: ${JSON.stringify({ ...body, ...result })}`);
  return result;
});
