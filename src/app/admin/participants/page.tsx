import type { Metadata } from "next";
import { Participants } from "./view";

export const metadata: Metadata = { title: "Participants" };

/** The dashboard links here with ?status=FAILED. */
export default async function Page({ searchParams }: PageProps<"/admin/participants">) {
  return <Participants showFailed={(await searchParams).status === "FAILED"} />;
}
