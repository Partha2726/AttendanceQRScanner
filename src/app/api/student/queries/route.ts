import { z } from "zod";
import { api, ApiError } from "@/lib/server/api";
import { askQuestion, CATEGORIES, MAX_OPEN_QUERIES } from "@/lib/server/people";
import { text } from "@/lib/server/schemas";

const Body = z.object({ category: z.enum(CATEGORIES, "Please choose what this is about."), message: text("your question", 1000) });

export const POST = api(["STUDENT"], Body, async ({ db, body, email }) => {
  if (!(await askQuestion(db, email, body.category, body.message)))
    throw new ApiError(409, `You already have ${MAX_OPEN_QUERIES} questions waiting. We'll get to them soon. If it's urgent, please ask at the desk.`);
});
