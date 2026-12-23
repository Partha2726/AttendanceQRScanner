import type { Db } from "./db";

export type Role = "ADMIN" | "OC" | "STUDENT";

export const normalEmail = (email: string) => email.trim().toLowerCase();

/** Admins named in the settings. They always have access, so nobody can be locked out. */
export function fixedAdmins(): string[] {
  return (process.env.INITIAL_ADMIN_EMAILS ?? "").split(",").map(normalEmail).filter(Boolean);
}

/** Looked up on every request, so adding or removing someone takes effect immediately. */
export async function resolveRole(db: Db, rawEmail: string): Promise<Role | null> {
  const email = normalEmail(rawEmail);
  if (!email) return null;
  if (fixedAdmins().includes(email)) return "ADMIN";
  const [row] = await db.query<{ role: Role | null }>(
    `select coalesce((select role from staff where email = $1),
                     (select 'STUDENT' where exists (select 1 from participants where email = $1))) as role`,
    [email],
  );
  return row.role;
}

export const studentDashboardOn = () => process.env.ENABLE_STUDENT_DASHBOARD === "true";

export const homeFor = (role: Role) => ({ ADMIN: "/admin", OC: "/scan", STUDENT: "/student" })[role];
