"use client";

import { Download } from "lucide-react";
import { useDeferredValue, useState } from "react";
import { buttonClass } from "@/components/button-class";
import { Empty, Field, Loading, Notice, PageTitle, Pager, Panel, Select } from "@/components/ui";
import { count, showDay } from "@/lib/client/format";
import { useLive } from "@/lib/client/use-live";
import type { RoundRow } from "@/lib/server/checkin";
import type { listLogs } from "@/lib/server/reports";
import { LogTable } from "../view";

export function Logs() {
  const [q, setQ] = useState("");
  const [round, setRound] = useState("");
  const [page, setPage] = useState(1);
  const search = useDeferredValue(q);
  const { data, error } = useLive<Awaited<ReturnType<typeof listLogs>>>(`/api/admin/logs?${new URLSearchParams({ q: search, round, page: String(page) })}`);
  const rounds = useLive<{ rounds: RoundRow[] }>("/api/admin/rounds").data?.rounds ?? [];
  const filtered = Boolean(q || round);
  return (
    <>
      <PageTitle note="Every check-in, newest first. Times are in Indian Standard Time."
        action={<a href="/api/admin/export" download className={buttonClass("primary")}><Download aria-hidden className="size-4" /> Export CSV</a>}>Logs</PageTitle>
      <div className="mb-4 grid gap-4 sm:grid-cols-[1fr_16rem]">
        <Field label="Search" type="search" placeholder="Name, registration number or scanner" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
        <Select label="Round" value={round} onChange={(e) => { setRound(e.target.value); setPage(1); }}>
          <option value="">All rounds</option>{rounds.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
        </Select>
      </div>
      {error && <Notice tone="problem" className="mb-4">{error}</Notice>}
      <Panel title={data ? count(data.total, "check-in") : "Check-ins"}>
        {!data ? <Loading /> : data.logs.length ? <LogTable rows={data.logs} dates={showDay} /> : <Empty title={filtered ? "Nothing matches that search." : "No check-ins yet."}>{!filtered && "They'll be listed here once scanning starts."}</Empty>}
        {data && <Pager {...data} onPage={setPage} />}
      </Panel>
    </>
  );
}
