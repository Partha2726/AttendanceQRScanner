import { z } from "zod";
import { api } from "@/lib/server/api";
import { text } from "@/lib/server/schemas";

const oneLine = (s: string) => s.replace(/\s+/g, " ");
const Body = z.object({ name: text("the event name", 100).transform(oneLine), details: z.string().trim().max(200, "Please keep the details under 200 characters.").transform(oneLine) });

export const PUT = api(["ADMIN"], Body, async ({ db, body }) => {
  await db.query("update app_state set event_name = $1, event_details = $2", [body.name, body.details]);
});
