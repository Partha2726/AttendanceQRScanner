import { z } from "zod";
import { api, ApiError, idParam } from "@/lib/server/api";
import { activateRound, deleteRound, stopRound } from "@/lib/server/checkin";

const GONE = "This round no longer exists.";

export const POST = api(["ADMIN"], z.object({ action: z.enum(["activate", "stop"]) }), async ({ db, params, body }) => {
  const id = idParam(params);
  if (body.action === "stop") {
    await stopRound(db, id);
  } else if (!(await activateRound(db, id))) {
    throw new ApiError(404, GONE);
  }
});

export const DELETE = api(["ADMIN"], null, async ({ db, params }) => {
  const result = await deleteRound(db, idParam(params));
  if (result === "ACTIVE") throw new ApiError(409, "This round is active. Stop it before deleting it.");
  if (result === "MISSING") throw new ApiError(404, GONE);
});
