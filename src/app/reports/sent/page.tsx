"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Archive, CalendarClock, Lock, Search } from "lucide-react";
import { Page } from "@/components/shell";
import { EmptyState, Input, PageHeader, Select, Tag } from "@/components/ui";
import { useStore } from "@/lib/store";
import { AUDIENCES } from "@/lib/report-types";
import { AudienceTag } from "@/components/reports/common";
import { formatDateTime } from "@/lib/dates";

export default function SentReports() {
  const { state } = useStore();
  const [q, setQ] = useState("");
  const [aud, setAud] = useState("");
  const [tpl, setTpl] = useState("");
  const names = [...new Set(state.sentReports.map((r) => r.templateName))].sort();
  const rows = useMemo(
    () =>
      [...state.sentReports]
        .filter((r) => (!aud || r.audience === aud) && (!tpl || r.templateName === tpl) && (!q || `${r.templateName} ${r.scopeLabel} ${r.narrative} ${r.number}`.toLowerCase().includes(q.toLowerCase())))
        .sort((a, b) => b.sentAt.localeCompare(a.sentAt)),
    [state.sentReports, q, aud, tpl],
  );
  const who = (id: string) => (id === "schedule" ? "Schedule" : state.users.find((u) => u.id === id)?.name ?? "");
  return (
    <Page crumbs={[{ label: "Reports", href: "/reports" }, { label: "Sent" }]} width="wide">
      <PageHeader title="Sent reports" lead="Every report that went out, exactly as it was sent. Copies are locked; a correction is sent as a new version linked to the original." />
      <div className="flex flex-wrap gap-2">
        <div className="relative">
          <Search size={15} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-faint" />
          <Input aria-label="Search sent reports" placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} className="w-56 pl-8" />
        </div>
        <Select aria-label="Report" value={tpl} onChange={(e) => setTpl(e.target.value)} className="w-52">
          <option value="">All reports</option>
          {names.map((n) => (
            <option key={n}>{n}</option>
          ))}
        </Select>
        <Select aria-label="Audience" value={aud} onChange={(e) => setAud(e.target.value)} className="w-40">
          <option value="">All audiences</option>
          {AUDIENCES.map((a) => (
            <option key={a}>{a}</option>
          ))}
        </Select>
      </div>
      {rows.length === 0 ? (
        <EmptyState icon={<Archive size={22} />} title="Nothing sent yet" body="Open a report and choose Send, or schedule it." />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-line">
          <table className="w-full min-w-[760px] text-[13px]">
            <thead className="text-left text-xs text-muted">
              <tr className="border-b border-line">
                <th className="px-3 py-2 font-normal">#</th>
                <th className="px-3 py-2 font-normal">Report</th>
                <th className="px-3 py-2 font-normal">Period</th>
                <th className="px-3 py-2 font-normal">Audience</th>
                <th className="px-3 py-2 font-normal">Sent</th>
                <th className="px-3 py-2 font-normal">By</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-line last:border-0 hover:bg-hover">
                  <td className="px-3 py-2.5 tabular-nums text-muted">{r.number}</td>
                  <td className="px-3 py-2.5">
                    <Link href={`/reports/sent/${r.id}`} className="font-medium hover:underline">
                      {r.templateName}
                    </Link>
                    <span className="text-muted"> · {r.scopeLabel}</span>
                    <span className="ml-2 inline-flex gap-1 align-middle">
                      {!r.frozen && <Tag>Text update</Tag>}
                      {r.correctedBy && <Tag tone="orange">Corrected</Tag>}
                      {r.version > 1 && <Tag tone="blue">Version {r.version}</Tag>}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-muted">{r.period.label.split(" · ").pop()}</td>
                  <td className="px-3 py-2.5">
                    <AudienceTag a={r.audience} />
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5">
                    <Lock size={11} className="mr-1 inline text-faint" />
                    {formatDateTime(r.sentAt)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5">
                    {r.sentBy === "schedule" && <CalendarClock size={12} className="mr-1 inline text-faint" />}
                    {who(r.sentBy)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Page>
  );
}
