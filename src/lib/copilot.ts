import { daysBetween, formatDate, todayISO } from "./dates";
import { byId, driftRadar, gateChecks, gateKeeper, isItemOverdue, kpiGapLabel, kpiOnTarget, needsYou, nextReleasePhase, projectStats } from "./selectors";
import { ITEM_PHASES, type AppState, type BacklogItem, type ItemPhase, type ItemType } from "./types";

/**
 * PMO Copilot (prototype). It reads the workspace and answers from it, and
 * every change it suggests is a proposal that waits for the person to confirm.
 * Rule-based here; the real product calls the model with the same contract.
 */

export interface Source {
  label: string;
  href: string;
}
export type Proposal =
  | { kind: "phase"; itemId: string; phase: ItemPhase; label: string }
  | { kind: "items"; projectId: string; items: { title: string; type: ItemType }[]; label: string };

export interface Answer {
  text: string;
  sources: Source[];
  proposal?: Proposal;
}

const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, " ").replace(/\s+/g, " ").trim();

function findItem(s: AppState, q: string, projectId?: string | null): BacklogItem | undefined {
  const nq = norm(q);
  const pool = s.items.filter((i) => !projectId || i.projectId === projectId);
  return (
    pool.find((i) => norm(i.code) === nq) ??
    pool.find((i) => norm(i.title) === nq) ??
    pool.find((i) => norm(i.title).includes(nq)) ??
    pool.find((i) => nq.split(" ").every((w) => norm(i.title).includes(w)))
  );
}

export function briefing(s: AppState, userId: string, projectId?: string | null): Answer {
  const today = todayISO();
  const needs = needsYou(s, userId, today).filter((n) => !projectId || n.projectId === projectId);
  const drift = driftRadar(s, today).filter((d) => !projectId || d.release.projectId === projectId);
  const kpis = s.kpis.filter((k) => (!projectId || k.projectId === projectId) && !kpiOnTarget(k));
  const lines: string[] = [];
  const approvals = needs.filter((n) => n.kind === "Approval");
  if (approvals.length) lines.push(`${approvals.length} gate${approvals.length > 1 ? "s" : ""} wait on you. ${approvals.map((a) => `${a.title} (${a.since.toLowerCase()}${a.ready ? ", ready to approve" : ", checks not met"})`).join("; ")}.`);
  const blocked = needs.filter((n) => n.kind === "Blocked");
  if (blocked.length) lines.push(`${blocked.map((b) => b.title).join(", ")} ${blocked.length > 1 ? "are" : "is"} blocked.`);
  if (drift.length) lines.push(`Drifting: ${drift.slice(0, 3).map((d) => `${byId(s.projects, d.release.projectId)?.name} v${d.release.version} is ${d.days} days late (${d.cause.toLowerCase()})`).join("; ")}.`);
  if (kpis.length) lines.push(`Off target: ${kpis.map((k) => `${k.name} (${kpiGapLabel(k).toLowerCase()})`).join(", ")}.`);
  if (!lines.length) lines.push("Nothing needs you right now. Every gate, item and KPI in scope is on track.");
  return {
    text: lines.join("\n\n"),
    sources: [
      ...approvals.slice(0, 2).map((a) => ({ label: a.title, href: a.href })),
      ...drift.slice(0, 2).map((d) => ({ label: `v${d.release.version} drift`, href: `/projects/${d.release.projectId}?tab=releases&release=${d.release.id}` })),
    ],
  };
}

export function ask(s: AppState, userId: string, raw: string, projectId?: string | null): Answer {
  const q = norm(raw);
  const today = todayISO();
  const scope = projectId ? byId(s.projects, projectId) : undefined;

  // "move X to testing"
  const move = raw.match(/move\s+(.+?)\s+to\s+(requirements|design|development|testing|ready for uat)/i);
  if (move) {
    const it = findItem(s, move[1]!, projectId);
    const phase = ITEM_PHASES.find((p) => p.toLowerCase() === move[2]!.toLowerCase())!;
    if (!it) return { text: `I couldn't find an item matching “${move[1]}”${scope ? ` in ${scope.name}` : ""}.`, sources: [] };
    return {
      text: `${it.code} “${it.title}” is in ${it.phase}. I can move it to ${phase}. Nothing changes until you confirm.`,
      sources: [{ label: `${it.code} ${it.title}`, href: `/projects/${it.projectId}?tab=backlog&item=${it.id}` }],
      proposal: { kind: "phase", itemId: it.id, phase, label: `Move ${it.code} to ${phase}` },
    };
  }

  // Kickoff notes: lines starting with - or • become items
  const bullets = raw.split("\n").map((l) => l.trim()).filter((l) => /^[-•*]\s+/.test(l)).map((l) => l.replace(/^[-•*]\s+/, ""));
  if (bullets.length >= 2) {
    const pid = projectId ?? s.projects[0]!.id;
    const items = bullets.map((t) => ({ title: t.charAt(0).toUpperCase() + t.slice(1), type: (/bug|fix|broken|error/i.test(t) ? "Bug" : /as an? /i.test(t) ? "Story" : "Feature") as ItemType }));
    const dupes = items.filter((i) => findItem(s, i.title, pid));
    return {
      text: `I structured your notes into ${items.length} backlog items for ${byId(s.projects, pid)?.name}:\n\n${items.map((i) => `• ${i.type}: ${i.title}`).join("\n")}${dupes.length ? `\n\nVerdict: ${dupes.map((d) => `“${d.title}”`).join(", ")} may already exist. Check before adding.` : "\n\nVerdict: none of these exist yet."}`,
      sources: [{ label: "Backlog", href: `/projects/${pid}?tab=backlog` }],
      proposal: { kind: "items", projectId: pid, items, label: `Add ${items.length} items to Requirements` },
    };
  }

  if (/overdue|late|behind/.test(q)) {
    const items = s.items.filter((i) => (!projectId || i.projectId === projectId) && isItemOverdue(s, i, today));
    const tasks = s.tasks.filter((t) => t.assigneeId === userId && t.status !== "Done" && t.due < today && (!projectId || t.projectId === projectId));
    return {
      text: items.length || tasks.length
        ? `${items.length} backlog items are past their release target${scope ? ` in ${scope.name}` : ""}, and you have ${tasks.length} overdue tasks.\n\n${items.slice(0, 5).map((i) => `• ${i.code} ${i.title} — ${i.phase}`).join("\n")}`
        : "Nothing is overdue.",
      sources: items.slice(0, 3).map((i) => ({ label: `${i.code} ${i.title}`, href: `/projects/${i.projectId}?tab=backlog&item=${i.id}` })),
    };
  }

  if (/approv|gate|sign/.test(q)) {
    const gates = s.releases.filter((r) => r.gate && (!projectId || r.projectId === projectId));
    if (!gates.length) return { text: "No gates are waiting for approval.", sources: [] };
    return {
      text: gates
        .map((r) => {
          const k = gateKeeper(s, r);
          const c = gateChecks(s, r);
          const fail = c.filter((x) => !x.passed);
          return `• ${byId(s.projects, r.projectId)?.name} v${r.version}: ${r.phase} → ${nextReleasePhase(r.phase)}, waiting ${daysBetween(r.gate!.requestedAt, today)} days on ${k?.role} (${byId(s.users, k?.userId)?.name ?? "nobody assigned"}). ${fail.length ? `Still needed: ${fail.map((f) => f.label).join("; ")}.` : "All checks pass."}`;
        })
        .join("\n"),
      sources: gates.map((r) => ({ label: `v${r.version} gate`, href: `/projects/${r.projectId}?tab=releases&release=${r.id}` })),
    };
  }

  if (/aging|ageing|stale|stuck|blocked/.test(q)) {
    const blocked = s.items.filter((i) => i.status === "Blocked" && (!projectId || i.projectId === projectId));
    return {
      text: blocked.length ? blocked.map((b) => `• ${b.code} ${b.title}: blocked ${b.blockedSince ? daysBetween(b.blockedSince, today) : "?"} days${b.comments.length ? ` — “${b.comments[b.comments.length - 1]!.text}”` : ""}`).join("\n") : "Nothing is blocked.",
      sources: blocked.map((b) => ({ label: b.code, href: `/projects/${b.projectId}?tab=backlog&item=${b.id}` })),
    };
  }

  if (/status|summar|health|how is|how s/.test(q) && (scope || s.projects.some((p) => q.includes(norm(p.name))))) {
    const p = scope ?? s.projects.find((x) => q.includes(norm(x.name)))!;
    const st = projectStats(s, p.id, today);
    return {
      text: `${p.name}: health ${st.health}%. ${st.done} of ${st.total} items shipped, ${st.overdue.length} overdue, ${st.blocked.length} blocked, ${st.kpisOnTarget} of ${st.kpis.length} KPIs on target, ${st.openRaid.length} open RAID entries.${st.oldestGate ? ` Oldest gate has waited ${daysBetween(st.oldestGate.gate!.requestedAt, today)} days.` : ""}`,
      sources: [{ label: p.name, href: `/projects/${p.id}` }],
    };
  }

  if (/brief|today|morning|what should|focus/.test(q)) return briefing(s, userId, projectId);

  if (/decision|decid/.test(q)) {
    const ds = s.decisions.filter((d) => (!projectId || d.projectId === projectId) && !d.supersededBy).slice(-4).reverse();
    return { text: ds.map((d) => `• #${d.number} ${d.title} (${formatDate(d.date)})`).join("\n") || "No decisions recorded yet.", sources: [{ label: "Decisions", href: "/decisions" }] };
  }

  return {
    text: "I can brief you, list overdue work, pending approvals or blocked items, summarise a project, or turn pasted kickoff notes (one “- item” per line) into backlog items. To change something, say it: “move Uptime status page to Testing”.",
    sources: [],
  };
}
