"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { Page } from "@/components/shell";
import { Avatar, Button, Callout, EmptyState, Progress, SectionTitle, StatusTag, Tabs, Tag } from "@/components/ui";
import { useStore } from "@/lib/store";
import { formatDateTime, monthShort, parseISO, relative, todayISO } from "@/lib/dates";
import { byId, fmtKpi, kpiGapLabel, kpiOnTarget, kpiProgress, milestoneState, needsYou, rolesHeldBy, selfApprovalRoles, type NeedKind } from "@/lib/selectors";
import { GATE_ROLES } from "@/lib/types";

type Filter = "all" | NeedKind;

export default function HomePage() {
  const { state, actions } = useStore();
  const me = byId(state.users, state.currentUserId)!;
  const today = todayISO();
  const [filter, setFilter] = useState<Filter>("all");
  const [showAll, setShowAll] = useState(false);

  const needs = useMemo(() => needsYou(state, me.id, today), [state, me.id, today]);
  const count = (k: NeedKind) => needs.filter((n) => n.kind === k).length;
  const filtered = filter === "all" ? needs : needs.filter((n) => n.kind === filter);
  const visible = showAll ? filtered : filtered.slice(0, 8);
  const projectsInvolved = new Set(needs.map((n) => n.projectId)).size;

  const myProjects = state.projects.filter((p) => p.leadId === me.id || GATE_ROLES.some((r) => p.roles[r] === me.id));
  const sod = myProjects
    .map((p) => ({ p, held: rolesHeldBy(p, me.id), self: selfApprovalRoles(p) }))
    .filter((x) => x.self.length > 0 && x.p.roles["Tech Lead"] === me.id);

  const kpisOff = state.kpis.filter((k) => myProjects.some((p) => p.id === k.projectId) && !kpiOnTarget(k));
  const milestones = state.milestones
    .filter((m) => myProjects.some((p) => p.id === m.projectId) && !m.done)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 5);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const d = parseISO(today);
  const longDate = d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  const tone = (k: NeedKind) => (k === "Approval" ? "purple" : k === "Blocked" ? "red" : "orange");

  return (
    <Page crumbs={[{ label: "Home" }]}>
      <div>
        <div className="mb-1.5 text-[13px] text-muted">{longDate}</div>
        <h1 className="text-[32px] font-bold leading-tight tracking-[-0.02em] sm:text-4xl">
          {greeting}, {me.name.split(" ")[0]}
        </h1>
        <p className="mt-2 text-base text-muted">
          {needs.length === 0
            ? "Nothing needs you right now."
            : `${needs.length} things need you: ${count("Approval")} ${count("Approval") === 1 ? "approval" : "approvals"}, ${count("Blocked")} blocked and ${count("Overdue")} overdue across ${projectsInvolved} ${projectsInvolved === 1 ? "project" : "projects"}.`}
        </p>
      </div>

      {sod.map(({ p, held, self }) => (
        <Callout
          key={p.id}
          icon={<AlertTriangle size={18} />}
          action={
            <Link href={`/projects/${p.id}?tab=people`} className="whitespace-nowrap text-sm font-medium text-link hover:underline">
              Assign roles
            </Link>
          }
        >
          <strong className="font-semibold">
            You hold {held.length} of {GATE_ROLES.length} gate roles on {p.name}.
          </strong>{" "}
          As Tech Lead you&apos;d also approve your own work as {self.join(" and ")}. Give {self.length === 1 ? "that role" : "those roles"} to someone else.
        </Callout>
      ))}

      <section className="flex flex-col gap-2">
        <div className="flex flex-wrap items-end gap-x-4 border-b border-line">
          <h2 className="pb-2.5 text-xl font-semibold">Needs you</h2>
          <Tabs<Filter>
            label="Filter needs"
            className="border-b-0"
            value={filter}
            onChange={(v) => {
              setFilter(v);
              setShowAll(false);
            }}
            tabs={[
              { id: "all", label: "All", count: needs.length },
              { id: "Approval", label: "Approvals", count: count("Approval") },
              { id: "Blocked", label: "Blocked", count: count("Blocked") },
              { id: "Overdue", label: "Overdue", count: count("Overdue") },
            ]}
          />
        </div>
        {filtered.length === 0 ? (
          <EmptyState title="All clear" body="Nothing in this list needs you. New approvals, blocked items and overdue work will show up here." />
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table min-w-[720px]">
              <thead>
                <tr>
                  <th scope="col" style={{ width: "38%" }}>Item</th>
                  <th scope="col" style={{ width: "20%" }}>Project</th>
                  <th scope="col" style={{ width: "12%" }}>Why</th>
                  <th scope="col" style={{ width: "18%" }}>Since</th>
                  <th scope="col" style={{ width: "12%" }}><span className="sr-only">Action</span></th>
                </tr>
              </thead>
              <tbody>
                {visible.map((n) => {
                  const p = byId(state.projects, n.projectId);
                  const releaseId = n.key.startsWith("gate-") ? n.key.slice(5) : null;
                  return (
                    <tr key={n.key}>
                      <td>
                        <Link href={n.href} className="font-medium hover:underline">
                          {n.title}
                        </Link>
                        <div className="text-xs text-muted">{n.subtitle}</div>
                      </td>
                      <td>
                        <Link href={`/projects/${n.projectId}`} className="hover:underline">
                          {p?.name}
                        </Link>
                      </td>
                      <td>
                        <Tag tone={tone(n.kind)}>{n.kind}</Tag>
                      </td>
                      <td className={n.kind === "Approval" ? "text-tone-red" : ""}>{n.since}</td>
                      <td className="text-right">
                        {releaseId ? (
                          <Button size="sm" variant="primary" onClick={() => actions.approveGate(releaseId)}>
                            Approve
                          </Button>
                        ) : (
                          <Link href={n.href} className="inline-flex h-7 items-center rounded-md border border-line px-2.5 text-xs font-medium hover:bg-hover">
                            Open
                          </Link>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {filtered.length > 8 && (
          <Button variant="ghost" className="self-start" onClick={() => setShowAll((s) => !s)}>
            {showAll ? "Show fewer" : `Show all ${filtered.length} →`}
          </Button>
        )}
      </section>

      <div className="grid gap-8 md:grid-cols-2">
        <section className="flex flex-col gap-3">
          <SectionTitle>KPIs off target</SectionTitle>
          {kpisOff.length === 0 ? (
            <p className="text-sm text-muted">Every KPI in your projects is on target.</p>
          ) : (
            <ul className="flex flex-col gap-4 pt-1">
              {kpisOff.map((k) => {
                const prog = kpiProgress(k);
                const t = prog < 0.5 ? "red" : "orange";
                return (
                  <li key={k.id} className="flex flex-col gap-1.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <Link href={`/projects/${k.projectId}?tab=kpis`} className="text-sm font-medium hover:underline">
                        {k.name}
                      </Link>
                      <Tag tone={t}>{kpiGapLabel(k)}</Tag>
                    </div>
                    <div className="text-[13px] text-muted">
                      {fmtKpi(k.current, k.unit)} now · target {fmtKpi(k.target, k.unit)} · {k.direction} is better
                    </div>
                    <Progress value={prog} tone={t} label={`${k.name} progress`} />
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="flex flex-col gap-3">
          <SectionTitle right={<Link href="/roadmap" className="text-[13px] text-link hover:underline">Roadmap</Link>}>Milestones</SectionTitle>
          {milestones.length === 0 ? (
            <p className="text-sm text-muted">No open milestones.</p>
          ) : (
            <ul>
              {milestones.map((m) => {
                const st = milestoneState(m, today);
                const md = parseISO(m.date);
                return (
                  <li key={m.id} className="flex items-center gap-3 border-b border-line py-2.5">
                    <div className="w-11 shrink-0 text-center">
                      <div className="text-[11px] font-semibold uppercase text-muted">{monthShort(md.getMonth())}</div>
                      <div className="text-lg font-semibold">{md.getDate()}</div>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium">{m.title}</div>
                      <div className="text-[13px] text-muted">
                        {byId(state.projects, m.projectId)?.name} · {relative(m.date, today)}
                      </div>
                    </div>
                    <StatusTag status={st} />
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
                <div className="min-w-0 flex-1">
                  <span className="font-medium">{u?.name}</span> {a.text}
                  {p && <span className="text-muted"> · {p.name}</span>}
                </div>
                <time className="shrink-0 text-xs text-muted" dateTime={a.at}>
                  {formatDateTime(a.at)}
                </time>
              </li>
            );
          })}
        </ul>
      </section>
    </Page>
  );
}
