import { redirect } from "next/navigation";
import { getDb } from "./db";
import { homeFor, resolveRole, type Role } from "./roles";
import { sessionEmail } from "./session";

/** For pages: sends anyone who shouldn't be here to the right place. The endpoints check again. */
export async function requireRole(allowed: Role[]) {
  const email = await sessionEmail();
  if (!email) redirect("/login");
  const role = await resolveRole(getDb(), email);
  if (!role) redirect("/no-access");
  if (!allowed.includes(role)) redirect(homeFor(role));
  return { email, role };
}
