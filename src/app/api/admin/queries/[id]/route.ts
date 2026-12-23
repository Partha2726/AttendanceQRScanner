import { after } from "next/server";
import { z } from "zod";
import { api, ApiError } from "@/lib/server/api";
import { answerQuery, QUERY_STATUSES } from "@/lib/server/people";
import { alertDevices } from "@/lib/server/push";

const Body = z
  .object({ status: z.enum(QUERY_STATUSES), response: z.string().trim().max(1000, "Please keep the reply under 1000 characters.") })
  .refine((b) => b.status !== "RESOLVED" || b.response, "Write a reply before resolving, so the student knows what happened.");

export const PATCH = api(["ADMIN"], Body, async ({ db, params, body, email }) => {
  const result = /^\d{1,15}$/.test(params.id) ? await answerQuery(db, params.id, body, email) : null;
  if (!result) throw new ApiError(404, "This question no longer exists.");
  if (result.newlyResolved) after(() => alertDevices(db, result.email, { title: "Your question was answered", body: body.response.slice(0, 160) }));
});
