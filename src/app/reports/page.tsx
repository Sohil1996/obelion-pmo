"use client";

import { useMemo, useState } from "react";
import { Copy, FileText, Lock, Send, Sparkles } from "lucide-react";
import { Page } from "@/components/shell";
import { Avatar, Button, ConfirmButton, cx, EmptyState, PageHeader, SectionTitle, Segmented, Select, StatusTag, Textarea } from "@/components/ui";
import { useStore } from "@/lib/store";
import { daysBetween, formatDate, todayISO } from "@/lib/dates";
import { byId, gateChecks, kpiGapLabel, kpiOnTarget, nextRelease, projectStats, releaseDaysLate, releaseItems } from "@/lib/selectors";
import type { AppState, Report } from "@/lib/types";

type Audience = Report["audience"];

/** Drafts an update from live data. Deterministic, so it always works without AI. */
function draft(s: AppState, projectId: string, audience: Audience): { title: string; body: string } {
  const p = byId(s.projects, projectId)!;
  const today = todayISO();
  const st = projectStats(s, projectId, today);
  const rel = nextRelease(s, projectId);
  const late = rel ? releaseDaysLate(rel, today) : 0;
  const items = rel ? releaseItems(s, rel).filter((i) => i.type !== "Epic") : [];
  const ready = items.filter((i) => i.phase === "Ready for UAT").length;
  const risks = s.raid.filter((r) => r.projectId === projectId && r.status !== "Closed" && (r.severity === "High" || r.severity === "Critical"));
  const kpis = st.kpis;
  const decisions = s.decisions.filter((d) => d.projectId === projectId && daysBetween(d.date, today) <= 30);
  const lines: string[] = [];
  const title = `${p.name} — ${audience === "Client" ? "update" : audience === "Leadership" ? "status for leadership" : "team update"}, ${formatDate(today)}`;

  if (rel) lines.push(`v${rel.version} ${rel.name} is in ${rel.phase}${late ? `, ${late} days past its ${formatDate(rel.targetDate)} target` : `, on track for ${formatDate(rel.targetDate)}`}. ${ready} of ${items.length} items are ready for UAT.`);
  if (rel?.gate) {
    const fail = gateChecks(s, rel).filter((c) => !c.passed);
    lines.push(fail.length ? `The ${rel.phase} gate is waiting; not yet met: ${fail.map((f) => f.label.toLowerCase()).join("; ")}.` : `The ${rel.phase} gate has everything it needs and is waiting for sign-off.`);
  }
  if (st.blocked.length) lines.push(`Blocked: ${st.blocked.map((b) => b.title).join(", ")}.`);
  if (audience !== "Team" && risks.length) lines.push(`Top risks: ${risks.map((r) => `${r.title} (${r.severity.toLowerCase()})`).join("; ")}.`);
  if (audience === "Leadership" && kpis.length) lines.push(`KPIs: ${kpis.map((k) => `${k.name} ${kpiOnTarget(k) ? "on target" : kpiGapLabel(k).toLowerCase()}`).join("; ")}.`);
  if (audience === "Team") lines.push(`Overdue items: ${st.overdue.length}. Open RAID: ${st.openRaid.length}.`);
  if (decisions.length) lines.push(`Decided this month: ${decisions.map((d) => `#${d.number} ${d.title}`).join("; ")}.`);
  const ask = audience === "Client" && st.blocked.length ? "\n\nWhat we need from you: help to unblock the items above." : audience === "Leadership" && late ? "\n\nDecision needed: hold the date and cut scope, or move the date." : "";
  return { title, body: lines.join("\n\n") + ask };
}

export default function ReportsPage() {
  const { state, actions, toast } = useStore();
  const [projectId, setProjectId] = useState(state.projects[0]!.id);
  const [audience, setAudience] = useState<Audience>("Client");
  const [openId, setOpenId] = useState<string | null>(null);
  const reports = useMemo(() => [...state.reports].sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [state.reports]);
  const open = byId(state.reports, openId) ?? reports[0];
  const [body, setBody] = useState<string | null>(null);
  const text = body ?? open?.body ?? "";

  const create = () => {
    const d = draft(state, projectId, audience);
    const id = actions.saveReport({ projectId, audience, title: d.title, body: d.body });
    setOpenId(id);
    setBody(null);
  };

  return (
    <Page crumbs={[{ label: "Reports" }]} width="wide">
      <PageHeader title="Reports" lead="Stakeholder updates drafted from live data. Edit until you send; then they're locked as a record." />

      <section className="flex flex-wrap items-center gap-2 rounded-lg border border-line p-3">
        <Sparkles size={15} className="ml-1 text-tone-purple" />
        <span className="text-sm font-medium">Draft an update for</span>
        <Select aria-label="Project" value={projectId} onChange={(e) => setProjectId(e.target.value)} className="w-48">
          {state.projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </Select>
        <Segmented label="Audience" value={audience} onChange={setAudience} options={[{ id: "Client", label: "Client" }, { id: "Leadership", label: "Leadership" }, { id: "Team", label: "Team" }]} />
        <span className="flex-1" />
        <Button variant="primary" onClick={create}>Draft it</Button>
      </section>

      {reports.length === 0 ? (
        <EmptyState icon={<FileText size={22} />} title="No reports yet" body="Pick a project and audience, then draft. The text comes from releases, gates, RAID, KPIs and decisions — nobody retypes it." />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
          <ul className="flex flex-col gap-1">
            {reports.map((r) => (
              <li key={r.id}>
                <button type="button" onClick={() => { setOpenId(r.id); setBody(null); }} className={cx("press flex w-full flex-col gap-1 rounded-lg px-3 py-2.5 text-left", open?.id === r.id ? "bg-active" : "hover:bg-hover")}>
                  <span className="line-clamp-2 text-[13px] font-medium">{r.title}</span>
                  <span className="flex items-center gap-2 text-xs text-muted"><StatusTag status={r.status} className="h-5 px-1.5 text-[11px]" />{r.audience} · {formatDate(r.createdAt, { year: false })}</span>
                </button>
              </li>
            ))}
          </ul>
          {open && (
            <section key={open.id} className="anim-enter flex flex-col gap-4">
              <SectionTitle
                hint={`${open.audience} · ${byId(state.projects, open.projectId)?.name}`}
                right={
                  <div className="flex items-center gap-2">
                    <Button size="sm" variant="ghost" onClick={() => { navigator.clipboard?.writeText(`${open.title}\n\n${text}`); toast("Copied"); }}><Copy size={13} /> Copy</Button>
                    {open.status === "Draft" && <ConfirmButton size="sm" variant="primary" title="Mark this report as sent?" body="Sent reports are locked so the record matches what stakeholders received. To change it later, you'll start a new draft." confirm="Mark as sent" onConfirm={() => { if (body !== null) actions.updateReport(open.id, { body }); actions.sendReport(open.id); setBody(null); }}><Send size={13} /> Mark as sent</ConfirmButton>}
                  </div>
                }
              >
                {open.title}
              </SectionTitle>
              {open.status === "Sent" ? (
                <>
                  <p className="flex items-center gap-1.5 text-[13px] text-muted"><Lock size={13} /> Sent {formatDate(open.sentAt!)} · locked</p>
                  <div className="whitespace-pre-wrap rounded-lg bg-callout px-5 py-4 text-sm leading-relaxed">{open.body}</div>
                </>
              ) : (
                <Textarea value={text} onChange={(e) => setBody(e.target.value)} onBlur={() => body !== null && actions.updateReport(open.id, { body })} className="min-h-[300px] text-[15px]" />
              )}
              <div className="flex items-center gap-2 text-xs text-muted">
                <Avatar name={byId(state.users, open.authorId)?.name ?? "?"} tone={byId(state.users, open.authorId)?.tone} size={18} />
                Drafted by {byId(state.users, open.authorId)?.name} from live data on {formatDate(open.createdAt)}
              </div>
            </section>
          )}
        </div>
      )}
    </Page>
  );
}
