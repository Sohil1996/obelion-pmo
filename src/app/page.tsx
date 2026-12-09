"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { AlertTriangle, ArrowRight, CheckCircle2, ChevronDown, Sparkles, Zap } from "lucide-react";
import { Page, useShell } from "@/components/shell";
import { Avatar, Button, Callout, EmptyState, Progress, ProjectIcon, SectionTitle, Segmented, Select, StatusTag, Tabs, Tag, cx } from "@/components/ui";
import { useMe, useStore } from "@/lib/store";
import { briefing } from "@/lib/copilot";
import { formatDateTime, monthShort, parseISO, relative, todayISO } from "@/lib/dates";
import { byId, driftRadar, fmtKpi, kpiGapLabel, kpiOnTarget, kpiProgress, milestoneState, needsYou, rolesHeldBy, selfApprovalRoles, type NeedKind } from "@/lib/selectors";
import { ITEM_TYPES, RACI_ROLES, type ItemType } from "@/lib/types";

type Filter = "all" | NeedKind;

export default function HomePage() {
  const { state, actions } = useStore();
  const me = useMe();
  const { openCopilot } = useShell();
  const today = todayISO();
  const [filter, setFilter] = useState<Filter>("all");
  const [showAll, setShowAll] = useState(false);
  const [briefOpen, setBriefOpen] = useState(true);

  const needs = useMemo(() => needsYou(state, me.id, today), [state, me.id, today]);
  const count = (k: NeedKind) => needs.filter((n) => n.kind === k).length;
  const filtered = filter === "all" ? needs : needs.filter((n) => n.kind === filter);
  const visible = showAll ? filtered : filtered.slice(0, 7);
  const myProjects = state.projects.filter((p) => p.leadId === me.id || RACI_ROLES.some((r) => p.roles[r] === me.id));
  const sod = myProjects.map((p) => ({ p, held: rolesHeldBy(p, me.id), self: selfApprovalRoles(p) })).filter((x) => x.self.length && x.p.roles["Tech Lead"] === me.id);
  const drift = driftRadar(state, today).filter((d) => myProjects.some((p) => p.id === d.release.projectId)).slice(0, 4);
  const kpisOff = state.kpis.filter((k) => myProjects.some((p) => p.id === k.projectId) && !kpiOnTarget(k));
  const milestones = state.milestones.filter((m) => myProjects.some((p) => p.id === m.projectId) && !m.done).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 5);
  const brief = useMemo(() => briefing(state, me.id), [state, me.id]);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const longDate = parseISO(today).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
  const tone = (k: NeedKind) => (k === "Approval" ? "purple" : k === "Blocked" ? "red" : "orange");

  return (
    <Page crumbs={[{ label: "Home" }]}>
      <div>
        <div className="mb-1.5 text-[13px] text-muted">{longDate}</div>
        <h1 className="text-[30px] font-bold leading-tight tracking-[-0.02em] sm:text-[34px]">{greeting}, {me.name.split(" ")[0]}</h1>
        <p className="mt-1.5 text-[15px] text-muted">
          {needs.length === 0 ? "You're clear. Nothing needs you right now." : `${needs.length} things need you: ${count("Approval")} ${count("Approval") === 1 ? "approval" : "approvals"}, ${count("Blocked")} blocked, ${count("Overdue")} overdue.`}
        </p>
      </div>

      <QuickCapture />

      <section className="rounded-lg bg-callout">
        <button type="button" onClick={() => setBriefOpen((o) => !o)} aria-expanded={briefOpen} className="flex w-full items-center gap-2 px-4 py-3 text-left">
          <Sparkles size={15} className="text-muted" />
          <span className="flex-1 text-sm font-semibold">Your briefing</span>
          <span className="text-xs text-muted">from live data · {formatDateTime(new Date().toISOString())}</span>
          <ChevronDown size={15} className={cx("text-muted transition-transform duration-200", !briefOpen && "-rotate-90")} />
        </button>
        <div className={cx("grid transition-[grid-template-rows] duration-200 ease-out", briefOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
          <div className="overflow-hidden">
            <div className="flex flex-col gap-3 px-4 pb-4">
              <div className="whitespace-pre-wrap text-sm leading-relaxed">{brief.text}</div>
              <div className="flex flex-wrap items-center gap-2">
                {brief.sources.map((s) => (
                  <Link key={s.href + s.label} href={s.href} className="rounded border border-line bg-bg px-1.5 py-0.5 text-xs text-muted hover:text-text">{s.label}</Link>
                ))}
                <span className="flex-1" />
                <Button size="sm" variant="ghost" onClick={() => openCopilot(null)}>Ask a follow-up <ArrowRight size={13} /></Button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {sod.map(({ p, held, self }) => (
        <Callout key={p.id} icon={<AlertTriangle size={18} />} action={<Link href={`/projects/${p.id}?tab=people`} className="whitespace-nowrap text-sm font-medium text-link hover:underline">Assign roles</Link>}>
          <strong className="font-semibold">You hold {held.length} of {RACI_ROLES.length} gate roles on {p.name}.</strong> As Tech Lead you&apos;d also approve your own work as {self.join(" and ")}.
        </Callout>
      ))}

      <section className="flex flex-col gap-2">
        <div className="flex flex-wrap items-end gap-x-4 border-b border-line">
          <h2 className="pb-2.5 text-lg font-semibold">Needs you</h2>
          <Tabs<Filter>
            label="Filter"
            size="sm"
            className="border-b-0"
            value={filter}
            onChange={(v) => { setFilter(v); setShowAll(false); }}
            tabs={[{ id: "all", label: "All", count: needs.length }, { id: "Approval", label: "Approvals", count: count("Approval") }, { id: "Blocked", label: "Blocked", count: count("Blocked") }, { id: "Overdue", label: "Overdue", count: count("Overdue") }]}
          />
        </div>
        {filtered.length === 0 ? (
          <EmptyState icon={<CheckCircle2 size={22} />} title="All clear" body="Approvals, blocked items and overdue work from all your projects land here." />
        ) : (
          <ul className="stagger flex flex-col">
            {visible.map((n) => {
              const p = byId(state.projects, n.projectId);
              return (
                <li key={n.key} className="group flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line py-2.5 last:border-b-0">
                  <Tag tone={tone(n.kind)} className="w-[74px] justify-center">{n.kind}</Tag>
                  <Link href={n.href} className="min-w-[200px] flex-1">
                    <span className="block text-sm font-medium group-hover:underline">{n.title}</span>
                    <span className="flex items-center gap-1.5 text-xs text-muted">
                      {p && <ProjectIcon letter={p.letter} tone={p.tone} size={14} />}
                      {p?.name} · {n.subtitle}
                    </span>
                  </Link>
                  <span className={cx("w-36 text-right text-[13px] tabular-nums", n.kind === "Approval" ? "text-tone-red" : "text-muted")}>{n.since}</span>
                  {n.releaseId && n.ready ? (
                    <Button size="sm" variant="primary" onClick={() => actions.approveGate(n.releaseId!)}>Approve</Button>
                  ) : (
                    <Link href={n.href} className="press inline-flex h-7 items-center rounded-md border border-line px-2.5 text-xs font-medium hover:bg-hover">{n.kind === "Approval" ? "Review" : "Open"}</Link>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {filtered.length > 7 && (
          <Button variant="ghost" className="self-start" onClick={() => setShowAll((s) => !s)}>{showAll ? "Show fewer" : `Show all ${filtered.length}`}</Button>
        )}
      </section>

      {drift.length > 0 && (
        <section className="flex flex-col gap-3">
          <SectionTitle hint="Late releases and the reason">Drift radar</SectionTitle>
          <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
            {drift.map((d) => {
              const p = byId(state.projects, d.release.projectId)!;
              return (
                <li key={d.release.id}>
                  <Link href={`/projects/${p.id}?tab=releases&release=${d.release.id}`} className="lift flex flex-col gap-1.5 rounded-lg border border-line p-3.5 hover:border-faint">
                    <span className="flex items-center gap-2 text-sm">
                      <ProjectIcon letter={p.letter} tone={p.tone} size={18} />
                      <span className="font-medium">{p.name} v{d.release.version}</span>
                      <span className="flex-1" />
                      <Tag tone="red">{d.days} days late</Tag>
                    </span>
                    <span className="text-[13px] text-muted">Cause: {d.cause}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
        <section className="flex flex-col gap-3">
          <SectionTitle>KPIs off target</SectionTitle>
          {kpisOff.length === 0 ? <p className="text-sm text-muted">Every KPI in your projects is on target.</p> : (
            <ul className="flex flex-col gap-4 pt-1">
              {kpisOff.map((k) => {
                const prog = kpiProgress(k);
                const t = prog < 0.5 ? "red" : "orange";
                return (
                  <li key={k.id} className="flex flex-col gap-1.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <Link href={`/projects/${k.projectId}?tab=strategy`} className="text-sm font-medium hover:underline">{k.name}</Link>
                      <Tag tone={t}>{kpiGapLabel(k)}</Tag>
                    </div>
                    <div className="text-[13px] text-muted">{fmtKpi(k.current, k.unit)} now · target {fmtKpi(k.target, k.unit)} · {k.direction} is better</div>
                    <Progress value={prog} tone={t} label={`${k.name} progress`} />
                  </li>
                );
              })}
            </ul>
          )}
        </section>
        <section className="flex flex-col gap-3">
          <SectionTitle right={<Link href="/roadmap" className="text-[13px] text-link hover:underline">Roadmap</Link>}>Milestones</SectionTitle>
          {milestones.length === 0 ? <p className="text-sm text-muted">No open milestones.</p> : (
            <ul>
              {milestones.map((m) => {
                const md = parseISO(m.date);
                return (
                  <li key={m.id} className="flex items-center gap-3 border-b border-line py-2.5 last:border-b-0">
                    <div className="w-11 shrink-0 text-center">
                      <div className="text-[11px] font-semibold uppercase text-muted">{monthShort(md.getMonth())}</div>
                      <div className="text-lg font-semibold tabular-nums">{md.getDate()}</div>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium">{m.title}</div>
                      <div className="text-[13px] text-muted">{byId(state.projects, m.projectId)?.name} · {relative(m.date, today)}</div>
                    </div>
                    <StatusTag status={milestoneState(m, today)} />
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      <section className="flex flex-col gap-3">
        <SectionTitle>Recent activity</SectionTitle>
        <ul className="flex flex-col">
          {state.activity.slice(0, 6).map((a) => {
            const u = byId(state.users, a.actorId);
            const p = byId(state.projects, a.projectId);
            return (
              <li key={a.id} className="flex items-start gap-3 py-2 text-sm">
                <Avatar name={u?.name ?? "?"} tone={u?.tone} size={22} />
                <div className="min-w-0 flex-1"><span className="font-medium">{u?.name}</span> {a.text}{p && <span className="text-muted"> · {p.name}</span>}</div>
                <time className="shrink-0 text-xs text-muted" dateTime={a.at}>{formatDateTime(a.at)}</time>
              </li>
            );
          })}
        </ul>
      </section>
    </Page>
  );
}

/** Say it once: capture a work item or a task without leaving Home. */
function QuickCapture() {
  const { state, actions } = useStore();
  const me = useMe();
  const [kind, setKind] = useState<"item" | "task">("item");
  const [text, setText] = useState("");
  const [projectId, setProjectId] = useState(state.projects[0]!.id);
  const [draft, setDraft] = useState<{ title: string; type: ItemType; priority: string } | null>(null);

  const structure = () => {
    const t = text.trim();
    const type: ItemType = /bug|fix|broken|error|crash/i.test(t) ? "Bug" : /^as an? /i.test(t) ? "Story" : /chore|update|upgrade|rename/i.test(t) ? "Chore" : "Feature";
    const priority = /urgent|asap|critical|blocker/i.test(t) ? "Critical" : /important|soon/i.test(t) ? "High" : "Medium";
    const title = t.replace(/\b(urgent|asap|critical|important|soon)\b/gi, "").replace(/\s+/g, " ").trim();
    setDraft({ title: title.charAt(0).toUpperCase() + title.slice(1), type, priority });
    actions.useAi(1);
  };
  const save = (title: string, type: ItemType, priority = "Medium") => {
    if (kind === "item") actions.addItem({ projectId, title, type, priority: priority as never });
    else actions.addTask({ title, projectId, assigneeId: me.id, status: "Pending", priority: priority as never, due: todayISO() });
    setText("");
    setDraft(null);
  };

  return (
    <section className="flex flex-col gap-2 rounded-lg border border-line p-2.5 transition-colors focus-within:border-faint">
      <form
        className="flex flex-wrap items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim()) (kind === "item" ? structure() : save(text.trim(), "Feature"));
        }}
      >
        <Zap size={16} className="ml-1 text-faint" />
        <input value={text} onChange={(e) => { setText(e.target.value); setDraft(null); }} placeholder={kind === "item" ? "Say it once — “add bulk import for transcripts, urgent”" : "A task for you — “chase NITC for security review”"} aria-label="Quick capture" className="h-9 min-w-[200px] flex-1 bg-transparent text-sm outline-none placeholder:text-faint" />
        <Segmented label="Capture as" value={kind} onChange={(v) => { setKind(v); setDraft(null); }} options={[{ id: "item", label: "Work item" }, { id: "task", label: "My task" }]} />
        <Select aria-label="Project" value={projectId} onChange={(e) => setProjectId(e.target.value)} className="h-8 w-40 text-[13px]">
          {state.projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </Select>
        <Button type="submit" variant="primary" disabled={!text.trim()}>{kind === "item" ? <><Sparkles size={13} /> Structure</> : "Add task"}</Button>
      </form>
      {kind === "item" && text.trim() && !draft && (
        <button type="button" onClick={() => save(text.trim(), "Feature")} className="ml-8 self-start text-xs text-muted hover:text-text hover:underline">Skip AI — add as written</button>
      )}
      {draft && (
        <div className="anim-enter ml-7 flex flex-wrap items-center gap-2 rounded-lg bg-callout px-3 py-2.5 text-[13px]">
          <span className="text-muted">Will add to {byId(state.projects, projectId)?.name} · Requirements:</span>
          <StatusTag status={draft.type} />
          <span className="font-medium">{draft.title}</span>
          <StatusTag status={draft.priority} />
          <span className="flex-1" />
          <Select aria-label="Type" value={draft.type} onChange={(e) => setDraft({ ...draft, type: e.target.value as ItemType })} className="h-7 w-auto text-[13px]">
            {ITEM_TYPES.map((t) => <option key={t}>{t}</option>)}
          </Select>
          <Button size="sm" onClick={() => setDraft(null)}>Edit</Button>
          <Button size="sm" variant="primary" onClick={() => save(draft.title, draft.type, draft.priority)}>Confirm</Button>
        </div>
      )}
    </section>
  );
}
