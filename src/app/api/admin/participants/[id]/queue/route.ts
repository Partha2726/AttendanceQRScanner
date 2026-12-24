import { api, ApiError, idParam } from "@/lib/server/api";
import { requeue } from "@/lib/server/participants";

export const POST = api(["ADMIN"], null, async ({ db, params }) => {
  if (!(await requeue(db, idParam(params)))) throw new ApiError(409, "Their pass is already in the queue.");
});
