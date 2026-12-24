import { getDb } from "@/lib/server/db";

/**
 * Runs once a day (see vercel.json) because Supabase pauses a free project after a week without use.
 * On Vercel only the scheduler can reach it: a function with a schedule trigger has no public address.
 */
export async function POST() {
  const started = Date.now();
  await getDb().query("select id from app_state");
  console.log(`Database answered in ${Date.now() - started} ms`);
  return new Response(null, { status: 204 });
}
