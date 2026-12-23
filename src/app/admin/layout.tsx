import { AdminShell } from "@/components/admin-shell";
import { requireRole } from "@/lib/server/page";

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const { email } = await requireRole(["ADMIN"]);
  return <AdminShell email={email}>{children}</AdminShell>;
}
