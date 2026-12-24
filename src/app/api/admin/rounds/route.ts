import { z } from "zod";
import { api, ApiError } from "@/lib/server/api";
import { createRound, listRounds } from "@/lib/server/checkin";
import { text } from "@/lib/server/schemas";

export const GET = api(["ADMIN"], null, async ({ db }) => ({ rounds: await listRounds(db) }));

const Body = z.object({ name: text("the round name", 60), time: z.union([z.literal("").transform(() => null), z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Please enter a time like 09:30.")]) });

export const POST = api(["ADMIN"], Body, async ({ db, body }) => {
  const id = await createRound(db, body.name, body.time);
  if (!id) throw new ApiError(409, "There's already a round with that name.");
  return { id };
});
