import type { ReactNode } from "react";
import Image from "next/image";

/** The simple centred screen used for signing in and for "you can't go further" messages. */
export function MessagePage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 px-4 py-12">
      <Image src="/nexus-logo.svg" alt="Nexus" width={56} height={56} unoptimized priority />
      <div className="space-y-4"><h1>{title}</h1>{children}</div>
    </main>
  );
}
