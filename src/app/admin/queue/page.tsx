import type { Metadata } from "next";
import { Queue } from "./view";

export const metadata: Metadata = { title: "Queue" };

export default function Page() {
  return <Queue />;
}
