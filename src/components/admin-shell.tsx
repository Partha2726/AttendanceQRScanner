"use client";

import { LayoutDashboard, ListChecks, Mail, MessageCircle, ScanLine, ScrollText, UserCog, Users } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useEffect, useRef } from "react";
import { ResetControl } from "./reset-control";
import { SenderBadge, SenderProvider } from "./sender";
import { SignOut } from "./sign-out";

const LINKS = [
  ["/admin", "Dashboard", LayoutDashboard], ["/admin/participants", "Participants", Users], ["/admin/queue", "Queue", Mail],
  ["/admin/rounds", "Rounds", ListChecks], ["/admin/queries", "Queries", MessageCircle], ["/admin/logs", "Logs", ScrollText], ["/admin/team", "Team", UserCog],
] as const;

export function AdminShell({ email, children }: { email: string; children: ReactNode }) {
  const path = usePathname();
  const menu = useRef<HTMLElement>(null);
  // On a phone the menu scrolls sideways, so bring the current page's link into view.
  useEffect(() => {
    const [bar, link] = [menu.current, menu.current?.querySelector<HTMLElement>('[aria-current="page"]')];
    if (bar && link) bar.scrollLeft = link.offsetLeft - (bar.clientWidth - link.offsetWidth) / 2;
  }, [path]);
  return (
    <SenderProvider>
      <a href="#main" className="sr-only z-10 bg-signal p-3 text-signal-ink focus:not-sr-only focus:absolute">Skip to the page</a>
      <div className="min-h-dvh lg:grid lg:grid-cols-[15rem_1fr]">
        <aside className="border-hairline bg-panel max-lg:border-b lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:border-r">
          <Link href="/admin" className="flex items-center gap-3 px-4 py-3 font-display text-title font-bold lg:py-5">
            <Image src="/nexus-logo.svg" alt="" width={32} height={32} unoptimized /> Nexus Attendance
          </Link>
          <nav ref={menu} aria-label="Admin" className="relative flex gap-1 overflow-x-auto px-2 pb-2 lg:flex-1 lg:flex-col lg:overflow-y-auto">
            {LINKS.map(([href, label, Icon]) => {
              const here = path === href;
              return (
                <Link key={href} href={href} aria-current={here ? "page" : undefined}
                  className={`flex min-h-10 shrink-0 items-center gap-3 rounded-xs px-3 -outline-offset-2 transition-colors duration-150 ${here ? "bg-active text-signal" : "text-frost hover:bg-raised"}`}>
                  <Icon aria-hidden className="size-4" /><span className="flex-1">{label}</span>{href === "/admin/queue" && <SenderBadge />}
                </Link>
              );
            })}
          </nav>
          <div className="hidden border-t border-hairline p-4 lg:block">
            <p className="truncate text-data text-haze" title={email}>{email}</p>
            <SignOut quiet />
          </div>
        </aside>
        <div className="min-w-0">
          <header className="flex flex-wrap items-center justify-end gap-2 border-b border-hairline px-4 py-2 lg:px-8">
            <Link href="/scan" className="mr-auto inline-flex min-h-10 items-center gap-2 font-mono text-data font-bold text-signal underline-offset-4 hover:underline"><ScanLine aria-hidden className="size-4" /> Open scanner</Link>
            <ResetControl />
            <div className="lg:hidden"><SignOut quiet /></div>
          </header>
          <main id="main" className="mx-auto max-w-6xl px-4 py-6 lg:px-8 lg:py-8">{children}</main>
        </div>
      </div>
    </SenderProvider>
  );
}
