import { requireRole } from "@/lib/server/page";

/** Everyone arrives here after signing in and is sent to the screen for their role. */
export default async function Home() {
  await requireRole([]);
}
