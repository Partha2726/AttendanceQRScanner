import type { Metadata } from "next";
import { Logs } from "./view";

export const metadata: Metadata = { title: "Logs" };

export default function Page() {
  return <Logs />;
}
