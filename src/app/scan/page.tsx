import type { Metadata } from "next";
import { requireRole } from "@/lib/server/page";
import { Scanner } from "./view";

export const metadata: Metadata = { title: "Scanner" };

export default async function ScanPage() {
  const { role } = await requireRole(["ADMIN", "OC"]);
  return <Scanner isAdmin={role === "ADMIN"} />;
}
