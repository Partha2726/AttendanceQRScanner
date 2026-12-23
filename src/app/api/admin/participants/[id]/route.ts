import { z } from "zod";
import { api, ApiError, idParam } from "@/lib/server/api";
import { deleteParticipant, updateParticipant } from "@/lib/server/participants";
import { email, text } from "@/lib/server/schemas";

export const PATCH = api(["ADMIN"], z.object({ name: text("the name", 120), email }), async ({ db, params, body }) => {
  const result = await updateParticipant(db, idParam(params), body);
  if (!result) throw new ApiError(404, "This participant no longer exists.");
  return result;
});

export const DELETE = api(["ADMIN"], null, async ({ db, params }) => {
  if (!(await deleteParticipant(db, idParam(params)))) throw new ApiError(404, "This participant no longer exists.");
});
