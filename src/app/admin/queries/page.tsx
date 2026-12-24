import type { Metadata } from "next";
import { Queries } from "./view";

export const metadata: Metadata = { title: "Queries" };

export default function Page() {
  return <Queries />;
}
