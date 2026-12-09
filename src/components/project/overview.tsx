"use client";

import Link from "next/link";
import { Avatar, EmptyState, SectionTitle, StatCard, Tag } from "../ui";
import { ReleaseCard } from "./release-card";
import { useStore } from "@/lib/store";
import { formatDateTime } from "@/lib/dates";
import { byId, gateWaitingDays, isDone, nextRelease, projectStats, selfApprovalRoles } from "@/lib/selectors";
import { GATE_ROLES, PHASES, type Project } from "@/lib/types";

export function OverviewTab({ project }: { project: Project }) {
  const { state } = useStore();
  const st = projectStats(state, project.id);
  const rel = nextRelease(state, project.id);
  const items = state.items.filter((i) => i.projectId === project.id);
  const max = Math.max(1, ...PHASES.map((p) => items.filter((i) => i.phase === p).length));
  const self = selfApprovalRoles(project);
  const activity = state.activity.filter((a) => a.projectId === project.id).slice(0, 5);

  return (
    <div className="flex flex-col gap-8">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <StatCard label="Items done" value={st.done} unit={`of ${st.total}`} caption={`${st.donePct}% · Released or marked done`} />
        <StatCard label="Overdue" value={st.overdue.length} tone={st.overdue.length ? "red" : undefined} caption="Release target passed" />
        <StatCard label="Blocked" value={st.blocked.length} caption={st.blocked[0]?.title ?? "Nothing blocked"} />
        <StatCard
          label="Gate waiting"
          value={st.oldestGate ? gateWaitingDays(st.oldestGate) : "—"}
          unit={st.oldestGate ? "days" : undefined}
          caption={st.oldestGate ? `${st.oldestGate.phase} → ${st.oldestGate.gate!.to}` : "No pending gates"}
        />
        <StatCard
          label="KPIs on target"
          value={st.kpisOnTarget}
          unit={`of ${st.kpis.length}`}
          caption={st.objectivesWithoutKpi ? `${st.objectivesWithoutKpi} of ${st.objectives.length} goals have no KPI` : "Every goal has a KPI"}
        />
      </div>

      <section className="flex flex-col gap-3.5">
        <SectionTitle right={<Link href={`/projects/${project.id}?tab=releases`} className="text-[13px] text-link hover:underline">All releases</Link>}>
          Next release
        </SectionTitle>
        {rel ? <ReleaseCard release={rel} /> : <EmptyState title="No upcoming release" body="Create a release to start tracking gates." />}
      </section>

      <div className="grid gap-8 md:grid-cols-2">
        <section className="flex flex-col gap-3">
          <SectionTitle right={<span className="text-[13px] text-muted">{items.length} items</span>}>Backlog by phase</SectionTitle>
          <ul className="flex flex-col gap-2 text-sm">
            {PHASES.map((p) => {
              const c = items.filter((i) => i.phase === p).length;
              return (
                <li key={p}>
                  <Link href={`/projects/${project.id}?tab=backlog&phase=${encodeURIComponent(p)}`} className="grid grid-cols-[110px_minmax(0,1fr)_28px] items-center gap-2.5 rounded hover:bg-hover">
                    <span>{p}</span>
                    <span className="h-2 rounded-full bg-tone-gray-bg">
                      <span className={p === "Released" ? "block h-full rounded-full bg-fill-green" : "block h-full rounded-full bg-fill-blue"} style={{ width: `${(c / max) * 100}%` }} />
                    </span>
                    <span className="text-right text-muted">{c}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
          <p className="text-[13px] text-muted">
            In lifecycle order. {items.filter(isDone).length} done; empty phases stay visible so gaps are obvious.
          </p>
        </section>

        <section className="flex flex-col gap-3">
          <SectionTitle right={<Link href={`/projects/${project.id}?tab=people`} className="text-[13px] text-link hover:underline">Edit</Link>}>
            Gate owners
          </SectionTitle>
          <table className="data-table">
            <tbody>
              {GATE_ROLES.map((r) => {
                const u = byId(state.users, project.roles[r]);
                return (
                  <tr key={r}>
                    <td className="text-muted" style={{ width: "40%" }}>{r}</td>
                    <td>{u ? <span className="flex items-center gap-2"><Avatar name={u.name} tone={u.tone} size={20} />{u.name}</span> : <span className="text-muted">Unassigned</span>}</td>
                    <td className="text-right">{self.includes(r) && <Tag tone="orange">Self-approval</Tag>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      </div>

      <section className="flex flex-col gap-3">
        <SectionTitle>Activity</SectionTitle>
        {activity.length === 0 ? (
          <p className="text-sm text-muted">No activity yet.</p>
        ) : (
          <ul>
            {activity.map((a) => {
              const u = byId(state.users, a.actorId);
              return (
                <li key={a.id} className="flex items-start gap-3 py-2 text-sm">
                  <Avatar name={u?.name ?? "?"} tone={u?.tone} size={22} />
                  <span className="flex-1">
                    <span className="font-medium">{u?.name}</span> {a.text}
                  </span>
                  <time className="text-xs text-muted" dateTime={a.at}>{formatDateTime(a.at)}</time>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
