import type { Metadata } from "next";
import { Team } from "./view";

export const metadata: Metadata = { title: "Team" };

export default function Page() {
  return <Team />;
}
