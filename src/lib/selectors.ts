import { daysBetween, todayISO } from "./dates";
import {
  GATE_APPROVER,
  GATE_ROLES,
  PHASES,
  type AppState,
  type BacklogItem,
  type GateRole,
  type Kpi,
  type Milestone,
  type Phase,
  type Project,
  type Release,
  type Task,
} from "./types";

/**
 * Every number the UI shows is computed here, from one copy of the data.
 * Screens never count things themselves, so they can't disagree.
 */

export const byId = <T extends { id: string }>(list: T[], id: string | null | undefined) =>
  id ? list.find((x) => x.id === id) : undefined;

/* ── Items ─────────────────────────────────────────── */

export const isDone = (i: BacklogItem) => i.status === "Done" || i.phase === "Released";

export function itemTargetDate(s: AppState, i: BacklogItem): string | null {
  return byId(s.releases, i.releaseId)?.targetDate ?? null;
}

/** Overdue = not done, and its release's target date has passed. */
export function isItemOverdue(s: AppState, i: BacklogItem, today = todayISO()): boolean {
  if (isDone(i)) return false;
  const t = itemTargetDate(s, i);
  return !!t && t < today;
}

/* ── Releases & gates ─────────────────────────────── */

export function nextPhase(p: Phase): Phase | null {
  const i = PHASES.indexOf(p);
  return i >= 0 && i < PHASES.length - 1 ? PHASES[i + 1] : null;
}

export function gateApprover(s: AppState, r: Release): { role: GateRole; userId: string | null } | null {
  if (!r.gate) return null;
  const role = GATE_APPROVER[r.gate.to];
  if (!role) return null;
  const project = byId(s.projects, r.projectId);
  return { role, userId: project?.roles[role] ?? null };
}

export function gateWaitingDays(r: Release, today = todayISO()): number {
  return r.gate ? daysBetween(r.gate.requestedAt, today) : 0;
}

export function releaseDaysLate(r: Release, today = todayISO()): number {
  if (r.phase === "Released") return 0;
  return Math.max(0, daysBetween(r.targetDate, today));
}

export function nextRelease(s: AppState, projectId: string): Release | undefined {
  return s.releases
    .filter((r) => r.projectId === projectId && r.phase !== "Released")
    .sort((a, b) => a.targetDate.localeCompare(b.targetDate))[0];
}

/* ── KPIs ─────────────────────────────────────────── */

export function kpiOnTarget(k: Kpi): boolean {
  return k.direction === "higher" ? k.current >= k.target : k.current <= k.target;
}

/** 0–1, direction-aware: for "lower is better", 45 vs 15 → 0.33. */
export function kpiProgress(k: Kpi): number {
  if (k.direction === "higher") return k.target === 0 ? 1 : Math.min(1, Math.max(0, k.current / k.target));
  return k.current === 0 ? 1 : Math.min(1, Math.max(0, k.target / k.current));
}

export function kpiGapLabel(k: Kpi): string {
  if (kpiOnTarget(k)) return "On target";
  if (k.direction === "lower") {
    const x = k.current / k.target;
    return x >= 1.95 ? `${Math.round(x * 10) / 10}× over target` : `${fmtNum(k.current - k.target)} ${k.unit} over`;
  }
  if (k.unit === "%" && k.target > 90) return `${fmtNum(k.target - k.current)} pts below`;
  return `${Math.round(kpiProgress(k) * 100)}% of target`;
}

export const fmtNum = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1).replace(/\.0$/, ""));
export const fmtKpi = (v: number, unit: string) => (unit === "%" ? `${fmtNum(v)}%` : unit ? `${fmtNum(v)} ${unit}` : fmtNum(v));

/* ── Milestones ───────────────────────────────────── */

export type MilestoneState = "Done" | "Missed" | "Due soon" | "On track";
export function milestoneState(m: Milestone, today = todayISO()): MilestoneState {
  if (m.done) return "Done";
  if (m.date < today) return "Missed";
  if (daysBetween(today, m.date) <= 14) return "Due soon";
  return "On track";
}

/* ── Roles: separation of duties ──────────────────── */

/**
 * The Tech Lead builds the work. If the same person also approves Testing
 * onwards (QA, DevOps, Business Lead), they sign off their own work.
 */
export function selfApprovalRoles(p: Project): GateRole[] {
  const tech = p.roles["Tech Lead"];
  if (!tech) return [];
  return (["QA Lead", "DevOps Lead", "Business Lead"] as GateRole[]).filter((r) => p.roles[r] === tech);
}

export function rolesHeldBy(p: Project, userId: string): GateRole[] {
  return GATE_ROLES.filter((r) => p.roles[r] === userId);
}

/* ── Project summary ──────────────────────────────── */

export function projectStats(s: AppState, projectId: string, today = todayISO()) {
  const items = s.items.filter((i) => i.projectId === projectId);
  const done = items.filter(isDone).length;
  const overdue = items.filter((i) => isItemOverdue(s, i, today));
  const blocked = items.filter((i) => i.status === "Blocked");
  const kpis = s.kpis.filter((k) => k.projectId === projectId);
  const objectives = s.objectives.filter((o) => o.projectId === projectId);
  const pendingGates = s.releases.filter((r) => r.projectId === projectId && r.gate);
  const oldestGate = pendingGates.sort((a, b) => a.gate!.requestedAt.localeCompare(b.gate!.requestedAt))[0];
  const openRaid = s.raid.filter((r) => r.projectId === projectId && r.status === "Open");
  const project = byId(s.projects, projectId);
  const assignedRoles = project ? GATE_ROLES.filter((r) => project.roles[r]).length : 0;

  // Health: simple, explainable blend shown in the UI caption.
  const parts = [
    items.length ? 1 - overdue.length / items.length : 1,
    items.length ? 1 - blocked.length / items.length : 1,
    kpis.length ? kpis.filter(kpiOnTarget).length / kpis.length : 1,
    assignedRoles / GATE_ROLES.length,
  ];
  const health = Math.round((parts.reduce((a, b) => a + b, 0) / parts.length) * 100);

  return {
    total: items.length,
    done,
    donePct: items.length ? Math.round((done / items.length) * 100) : 0,
    overdue,
    blocked,
    kpis,
    kpisOnTarget: kpis.filter(kpiOnTarget).length,
    objectives,
    objectivesWithoutKpi: objectives.filter((o) => o.kpiIds.length === 0).length,
    oldestGate,
    openRaid,
    assignedRoles,
    health,
  };
}

/* ── Needs you ────────────────────────────────────── */

export type NeedKind = "Approval" | "Blocked" | "Overdue";
export interface Need {
  key: string;
  kind: NeedKind;
  title: string;
  subtitle: string;
  projectId: string;
  since: string;
  sortDays: number;
  href: string;
}

/** What the person must act on: gates they approve, and blocked/overdue work in projects they lead or own. */
export function needsYou(s: AppState, userId: string, today = todayISO()): Need[] {
  const out: Need[] = [];
  for (const r of s.releases) {
    const a = gateApprover(s, r);
    if (a && a.userId === userId) {
      const d = gateWaitingDays(r, today);
      out.push({
        key: `gate-${r.id}`,
        kind: "Approval",
        title: `Release v${r.version}: move to ${r.gate!.to}`,
        subtitle: `Gate · you approve as ${a.role}`,
        projectId: r.projectId,
        since: `Waiting ${d} days`,
        sortDays: d + 10_000,
        href: `/projects/${r.projectId}?tab=releases`,
      });
    }
  }
  const mine = (i: BacklogItem) => {
    const p = byId(s.projects, i.projectId);
    return i.ownerId === userId || p?.leadId === userId;
  };
  for (const i of s.items) {
    if (!mine(i)) continue;
    if (i.status === "Blocked") {
      const d = i.blockedSince ? daysBetween(i.blockedSince, today) : 0;
      out.push({
        key: `blk-${i.id}`,
        kind: "Blocked",
        title: i.title,
        subtitle: `${i.code} · ${i.phase}`,
        projectId: i.projectId,
        since: i.blockedSince ? `Blocked ${d} days` : "Blocked",
        sortDays: d + 5_000,
        href: `/projects/${i.projectId}?tab=backlog&item=${i.id}`,
      });
    } else if (isItemOverdue(s, i, today)) {
      const t = itemTargetDate(s, i)!;
      const d = daysBetween(t, today);
      const rel = byId(s.releases, i.releaseId);
      out.push({
        key: `od-${i.id}`,
        kind: "Overdue",
        title: i.title,
        subtitle: `${i.code} · in v${rel?.version}`,
        projectId: i.projectId,
        since: `${d} days past target`,
        sortDays: d,
        href: `/projects/${i.projectId}?tab=backlog&item=${i.id}`,
      });
    }
  }
  return out.sort((a, b) => b.sortDays - a.sortDays);
}

/* ── Tasks ────────────────────────────────────────── */

export const isTaskOverdue = (t: Task, today = todayISO()) => t.status !== "Done" && t.due < today;

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
}
