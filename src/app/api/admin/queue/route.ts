import { z } from "zod";
import { api, ApiError } from "@/lib/server/api";
import { flushQueue, queueStatus, retryFailed, setPaused } from "@/lib/server/queue";

export const GET = api(["ADMIN"], null, ({ db }) => queueStatus(db));

export const POST = api(["ADMIN"], z.object({ action: z.enum(["flush", "retry", "pause", "resume"]) }), async ({ db, body }) => {
  if (body.action === "pause") return setPaused(db, "Paused by an admin.");
  if (body.action === "resume") return setPaused(db, null);
  const { eventName } = await queueStatus(db);
  if (!eventName) throw new ApiError(409, "Add the event name first, so the email says what the pass is for.");
  return { queued: body.action === "flush" ? await flushQueue(db) : await retryFailed(db) };
});
