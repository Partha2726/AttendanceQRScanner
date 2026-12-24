import { after } from "next/server";
import { z } from "zod";
import { api } from "@/lib/server/api";
import { announce, listAnnouncements } from "@/lib/server/people";
import { alertDevices } from "@/lib/server/push";
import { text } from "@/lib/server/schemas";

export const maxDuration = 60;

export const GET = api(["ADMIN"], null, async ({ db }) => {
  const [{ devices }] = await db.query<{ devices: number }>("select count(*)::int as devices from push_subscriptions");
  return { announcements: await listAnnouncements(db), devices };
});

export const POST = api(["ADMIN"], z.object({ message: text("the announcement", 200) }), async ({ db, body, email }) => {
  await announce(db, body.message, email);
  after(() => alertDevices(db, null, { title: "Nexus", body: body.message }));
});
