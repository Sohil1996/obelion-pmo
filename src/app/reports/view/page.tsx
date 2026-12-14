"use client";

import Link from "next/link";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { BellPlus, CalendarClock, ChevronDown, Download, Eye, FileSpreadsheet, FileText, Filter, Lock, Send, Star, X } from "lucide-react";
import { Page } from "@/components/shell";
import { Button, Callout, cx, EmptyState, Field, Input, Menu, MenuItem, Modal, Select, Textarea } from "@/components/ui";
import { useStore } from "@/lib/store";
import { useReporting } from "@/lib/use-reporting";
import type { Audience, PeriodKey, Recipient, ScopeRef } from "@/lib/report-types";
import { AUDIENCES, CATEGORY_LABEL } from "@/lib/report-types";
import { draftNarrative, fmt, visibleEx, type ReportData } from "@/lib/reporting";
import { ReportDocument, visibleSections } from "@/components/reports/report-document";
import { exportCsv } from "@/components/reports/export";
import { AudienceTag, ScopeSelect, decScope, defaultScope, encScope, PeriodSelect, RecipientPicker, ScheduleDialog, scopeLabel, useLiveReport } from "@/components/reports/common";
import { todayISO } from "@/lib/dates";

export default function ReportViewPage() {
  return (
    <Suspense fallback={null}>
      <Viewer />
    </Suspense>
  );
}

function Viewer() {
  const sp = useSearchParams();
  const router = useRouter();
  const { state, actions, toast } = useStore();
  const rep = useReporting();
  const correctId = sp.get("correct");
  const original = correctId ? state.sentReports.find((r) => r.id === correctId) : null;
  const tid = sp.get("t") ?? original?.templateId;
  // A system report adjusted for this workspace keeps its old links working.
  const t = rep.templates.find((x) => x.id === tid) ?? rep.templates.find((x) => x.replaces === tid);
  const scope: ScopeRef = decScope(sp.get("scope")) ?? original?.scope ?? (t ? defaultScope(state, t, rep.role) : { kind: "portfolio", id: "pf-all" });
  const [periodKey, setPeriodKey] = useState<PeriodKey>((sp.get("period") as PeriodKey) ?? original?.period.key ?? t?.defaultPeriod ?? "thisWeek");
  const [custom, setCustom] = useState({ from: original?.period.from ?? todayISO().slice(0, 8) + "01", to: original?.period.to ?? todayISO() });
  const [audience, setAudience] = useState<Audience>((sp.get("as") as Audience) ?? original?.audience ?? t?.audiences[0] ?? "PMO");
  const [f, setF] = useState({ project: "", dept: "", owner: "", health: "" });
  const [narr, setNarr] = useState<string | null>(null);
  const [drafting, setDrafting] = useState(false);
  const [sendOpen, setSendOpen] = useState(!!original);
  const [schedOpen, setSchedOpen] = useState(false);
  const [subOpen, setSubOpen] = useState(false);
  const customRange = useMemo(() => (periodKey === "custom" ? custom : undefined), [periodKey, custom]);
  const live = useLiveReport(t, scope, periodKey, customRange, audience);

  const opened = useRef("");
  useEffect(() => {
    if (!t || !rep.can("run") || rep.locked(t)) return;
    const k = `${t.id}|${encScope(scope)}`;
    if (opened.current === k) return;
    opened.current = k;
    actions.markOpened(t.id, scope);
  }, [t, scope, actions, rep]);

  const setScope = (s: ScopeRef) => {
    const q = new URLSearchParams(sp.toString());
    q.set("scope", encScope(s));
    q.delete("correct");
    router.replace(`/reports/view?${q.toString()}`);
    setNarr(null);
    setF({ project: "", dept: "", owner: "", health: "" });
  };

  // Filters narrow the same data the view, PDF and Excel all use.
  const data = useMemo(() => {
    if (!live) return null;
    const d = live.d;
    let pids = d.projectIds;
    if (f.project) pids = pids.filter((p) => p === f.project);
    if (f.dept) pids = pids.filter((p) => d.ctx.projects.find((x) => x.id === p)?.department === f.dept);
    if (f.health) pids = pids.filter((p) => d.health[p] === f.health);
    const keep = (e: { projectId: string; ownerId?: string | null }) => pids.includes(e.projectId) && (!f.owner || e.ownerId === f.owner);
    return { ...d, projectIds: pids, exceptions: d.exceptions.filter(keep), resolved: d.resolved.filter((e) => pids.includes(e.projectId)) } as ReportData;
  }, [live, f]);

  if (!t) {
    return (
      <Page crumbs={[{ label: "Reports", href: "/reports" }, { label: "Not found" }]}>
        <EmptyState title="This report isn't available" body="It may have been removed or unpublished." action={<Link href="/reports"><Button variant="secondary">Back to reports</Button></Link>} />
      </Page>
    );
  }
  if (!rep.can("run") || rep.locked(t)) {
    return (
      <Page crumbs={[{ label: "Reports", href: "/reports" }, { label: t.name }]}>
        <EmptyState icon={<Lock size={22} />} title={rep.locked(t) ? `${t.name} isn't in your ${rep.planName} plan` : "You don't have access to run reports"} body={rep.locked(t) ? "Ask your workspace owner about upgrading." : "Ask a workspace admin to give your role access in Report settings."} action={<Link href="/reports"><Button variant="secondary">Back to reports</Button></Link>} />
      </Page>
    );
  }
  if (!live || !data) return null;
  const hidden = live.hidden;
  const sections = visibleSections(t.sections, hidden, rep.released, scope.kind);
  const auto = draftNarrative(t, data, hidden);
  const narrative = narr ?? auto;
  const fav = rep.prefs.favourites.includes(t.id);
  const label = scopeLabel(state, scope);
  const projects = live.d.projectIds.map((id) => state.projects.find((p) => p.id === id)!).filter(Boolean);
  const depts = [...new Set(projects.map((p) => p.department).filter(Boolean))] as string[];
  const owners = [...new Set(live.d.exceptions.map((e) => e.ownerId).filter(Boolean))] as string[];
  const filtered = Object.values(f).some(Boolean);
  const drill = audience !== "Client";
  const subscribed = state.reportSchedules.find((s) => s.personal && s.ownerId === state.currentUserId && s.templateId === t.id && encScope(s.scope) === encScope(scope));

  const draftAi = () => {
    setDrafting(true);
    setTimeout(() => {
      actions.useAi(1);
      const extra = data.exceptions.filter(visibleEx(hidden)).filter((e) => e.severity === "high").slice(0, 2);
      setNarr(`${auto}${extra.length ? ` Needs attention first: ${extra.map((e) => e.title.charAt(0).toLowerCase() + e.title.slice(1)).join("; ")}.` : ""}`);
      setDrafting(false);
      toast("Drafted from the report data · edit before sending");
    }, 700);
  };
  const print = () => {
    const t0 = performance.now();
    window.print();
    if (performance.now() - t0 > 15000) toast("The PDF took longer than usual", { tone: "error" });
  };

  return (
    <Page crumbs={[{ label: "Reports", href: "/reports" }, { label: t.name }]} width="wide">
      <div data-print-hide className="flex flex-col gap-3">
        <div className="flex flex-wrap items-start gap-3">
          <div className="min-w-0 flex-1">
            <h1 className="flex items-center gap-2 text-[26px] font-bold leading-tight tracking-[-0.02em]">
              {t.name}
              <button type="button" aria-label={fav ? "Remove from favourites" : "Add to favourites"} aria-pressed={fav} onClick={() => actions.toggleFavourite(t.id)} className={cx("flex size-8 items-center justify-center rounded hover:bg-hover", fav ? "text-tone-yellow" : "text-faint")}>
                <Star size={18} fill={fav ? "currentColor" : "none"} />
              </button>
            </h1>
            <p className="text-[13px] text-muted">
              {t.question} · Decision: {t.decision.toLowerCase()}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {subscribed ? (
              <Button variant="ghost" onClick={() => actions.deleteSchedule(subscribed.id)}>
                <BellPlus size={14} /> Unsubscribe
              </Button>
            ) : (
              <Button variant="ghost" onClick={() => setSubOpen(true)}>
                <BellPlus size={14} /> Subscribe
              </Button>
            )}
            {rep.can("export") && (
              <Menu
                align="right"
                trigger={({ toggle }) => (
                  <Button variant="secondary" onClick={toggle}>
                    <Download size={14} /> Export <ChevronDown size={13} />
                  </Button>
                )}
              >
                {(close) => (
                  <>
                    <MenuItem icon={<FileText size={14} />} hint={`${state.reportSettings.branding.pageSize} ${state.reportSettings.branding.orientation}`} onClick={() => (close(), setTimeout(print, 50))}>
                      PDF
                    </MenuItem>
                    <MenuItem icon={<FileSpreadsheet size={14} />} hint="CSV" onClick={() => (close(), exportCsv(`${t.name} - ${label} - ${data.period.to}`, data, hidden), toast("Exported for Excel"))}>
                      Excel
                    </MenuItem>
                  </>
                )}
              </Menu>
            )}
            {rep.can("schedule") && (
              <Button variant="secondary" onClick={() => setSchedOpen(true)}>
                <CalendarClock size={14} /> Schedule
              </Button>
            )}
            {rep.can("send") && (
              <Button variant="primary" onClick={() => setSendOpen(true)}>
                <Send size={14} /> Send
              </Button>
            )}
          </div>
        </div>

        {original && (
          <Callout tone="blue" icon={<Lock size={15} />}>
            Correcting report #{original.number} ({original.templateName}, sent {fmt(original.sentAt.slice(0, 10))}). The original stays as it was; this one is sent as version {original.version + 1} and linked to it.
          </Callout>
        )}

        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-line p-2.5">
          <ScopeSelect t={t} value={scope} onChange={setScope} className="w-64" />
          <PeriodSelect value={periodKey} onChange={(v) => (setPeriodKey(v), setNarr(null))} />
          {periodKey === "custom" && (
            <>
              <Input type="date" aria-label="From" value={custom.from} max={custom.to} onChange={(e) => e.target.value && setCustom({ ...custom, from: e.target.value })} className="w-36" />
              <Input type="date" aria-label="To" value={custom.to} min={custom.from} onChange={(e) => e.target.value && setCustom({ ...custom, to: e.target.value })} className="w-36" />
            </>
          )}
          <span className="flex-1" />
          <span className="inline-flex items-center gap-1.5 text-[13px] text-muted">
            <Eye size={14} /> View as
          </span>
          <Select aria-label="View as audience" value={audience} onChange={(e) => (setAudience(e.target.value as Audience), setNarr(null))} className="w-32">
            {AUDIENCES.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </Select>
        </div>

        {scope.kind !== "release" && live.d.projectIds.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-[13px]">
            <Filter size={14} className="text-faint" />
            {live.d.projectIds.length > 1 && (
              <Select aria-label="Project" value={f.project} onChange={(e) => setF({ ...f, project: e.target.value })} className="w-40">
                <option value="">All projects</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>
            )}
            {depts.length > 1 && (
              <Select aria-label="Team" value={f.dept} onChange={(e) => setF({ ...f, dept: e.target.value })} className="w-36">
                <option value="">All teams</option>
                {depts.map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </Select>
            )}
            {!hidden.has("people") && (
              <Select aria-label="Owner" value={f.owner} onChange={(e) => setF({ ...f, owner: e.target.value })} className="w-36">
                <option value="">Any owner</option>
                {owners.map((o) => (
                  <option key={o} value={o}>
                    {state.users.find((u) => u.id === o)?.name}
                  </option>
                ))}
              </Select>
            )}
            {live.d.projectIds.length > 1 && (
              <Select aria-label="Health" value={f.health} onChange={(e) => setF({ ...f, health: e.target.value })} className="w-32">
                <option value="">Any health</option>
                <option>Red</option>
                <option>Amber</option>
                <option>Green</option>
              </Select>
            )}
            {filtered && (
              <Button size="sm" variant="ghost" onClick={() => setF({ project: "", dept: "", owner: "", health: "" })}>
                <X size={13} /> Clear filters
              </Button>
            )}
          </div>
        )}

        {audience !== t.audiences[0] && (
          <p className="flex flex-wrap items-center gap-1.5 text-[13px] text-muted">
            Previewing as <AudienceTag a={audience} />
            {hidden.size ? <>· hidden: {[...hidden].map((c) => CATEGORY_LABEL[c].label.toLowerCase()).join(", ")}</> : "· nothing hidden"}
            {audience === "Client" && " · links to internal items are switched off"}
          </p>
        )}
      </div>

      {data.projectIds.length === 0 ? (
        <EmptyState title={filtered ? "No project matches these filters" : "No projects in this scope"} body={filtered ? "Clear a filter to see more." : "Check the portfolio's rules in Report settings."} />
      ) : (
        <div className="rounded-xl border border-line p-5 sm:p-7 print:border-0 print:p-0">
          <ReportDocument title={t.name} d={data} sections={sections} audience={audience} hidden={hidden} branding={state.reportSettings.branding} narrative={narrative} onNarrative={setNarr} onDraft={rep.aiOn ? draftAi : undefined} drafting={drafting} drill={drill} scopeLabel={label} />
        </div>
      )}

      <SendDialog
        open={sendOpen}
        onClose={() => setSendOpen(false)}
        title={t.name}
        audience={audience}
        setAudience={(a) => (setAudience(a), setNarr(null))}
        defaultRecipients={original?.recipients}
        correction={!!original}
        hiddenCount={hidden.size}
        onSend={(recipients, message) => {
          const id = actions.sendNow({ templateId: t.id, scope, periodKey, custom: customRange, audience, recipients, message, narrative, correctionOf: original?.id ?? null }, rep.system);
          setSendOpen(false);
          router.push(`/reports/sent/${id}`);
        }}
      />
      {schedOpen && <ScheduleDialog open onClose={() => setSchedOpen(false)} t={t} scope={scope} audience={audience} />}
      {subOpen && <ScheduleDialog open personal onClose={() => setSubOpen(false)} t={t} scope={scope} audience={audience} />}
    </Page>
  );
}

function SendDialog({ open, onClose, title, audience, setAudience, onSend, defaultRecipients, correction, hiddenCount }: { open: boolean; onClose: () => void; title: string; audience: Audience; setAudience: (a: Audience) => void; onSend: (r: Recipient[], m: string) => void; defaultRecipients?: Recipient[]; correction: boolean; hiddenCount: number }) {
  const { state } = useStore();
  const [rcpt, setRcpt] = useState<Recipient[]>(defaultRecipients ?? []);
  const [msg, setMsg] = useState(correction ? "Correction to the report we sent earlier: " : "");
  const [err, setErr] = useState("");
  const go = () => {
    if (!rcpt.length) return setErr("Add at least one recipient.");
    onSend(rcpt, msg);
  };
  return (
    <Modal
      open={open}
      onClose={onClose}
      wide
      title={correction ? `Send a correction of ${title}` : `Send ${title}`}
      footer={
        <>
          <span className="mr-auto inline-flex items-center gap-1.5 text-xs text-muted">
            <Lock size={12} /> Once sent, this copy is locked. Changes go out as a correction.
          </span>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={go}>
            <Send size={13} /> {correction ? "Send correction" : "Send and lock"}
          </Button>
        </>
      }
    >
      <Field label="Audience" hint={audience === "Client" ? "Clients never see internal risks, blockers, gates, people or decisions, in the report, the PDF or the links." : `What this audience can't see is removed before sending${hiddenCount ? ` (${hiddenCount} data type${hiddenCount === 1 ? "" : "s"})` : ""}.`}>
        {(id) => (
          <Select id={id} value={audience} onChange={(e) => setAudience(e.target.value as Audience)}>
            {AUDIENCES.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </Select>
        )}
      </Field>
      <div className="flex flex-col gap-1.5">
        <span className="text-[13px] font-medium">Recipients</span>
        <RecipientPicker value={rcpt} onChange={(v) => (setRcpt(v), setErr(""))} audience={audience} />
        {err && <p className="text-xs text-tone-red">{err}</p>}
      </div>
      <Field label="Message" optional>
        {(id) => <Textarea id={id} value={msg} onChange={(e) => setMsg(e.target.value)} placeholder="Shown above the report in the email" />}
      </Field>
      <p className="rounded-md bg-callout px-3 py-2 text-[13px]">
        Recipients get the report exactly as you see it under <b>View as {audience}</b>, with a PDF attached{state.reportSettings.branding.language === "ar" ? " in Arabic" : ""}. You can preview other audiences before sending.
      </p>
    </Modal>
  );
}
