"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createSeed, SEED_VERSION } from "./seed";
import { todayISO } from "./dates";
import { reportActions } from "./report-actions";
import { byId, decisionAudience, gateChecks, gateKeeper, nextReleasePhase, nextVersion } from "./selectors";
import {
  ITEM_PHASES,
  type AppState,
  type BacklogItem,
  type Client,
  type Decision,
  type Evidence,
  type ItemPhase,
  type Kpi,
  type Milestone,
  type Objective,
  type Persona,
  type Project,
  type RaciRole,
  type RaidEntry,
  type Release,
  type Report,
  type Resource,
  type Rule,
  type Stakeholder,
  type Task,
  type User,
} from "./types";

const STORAGE_KEY = "obelion-pmo:state";
const SESSION_KEY = "obelion-pmo:session";

export const uid = (p: string) =>
  `${p}-${typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID().slice(0, 8) : Math.random().toString(36).slice(2, 10)}`;

type Log = { text: string; projectId?: string | null; actorId?: string };
export type Toast = { id: string; text: string; tone?: "default" | "success" | "error"; undo?: () => void };

function useAppStore() {
  const [state, setState] = useState<AppState>(createSeed);
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<string | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as AppState;
        if (saved.version === SEED_VERSION) setState(saved);
      }
      setSession(localStorage.getItem(SESSION_KEY));
    } catch {
      /* storage unavailable: run on seed data */
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* ignore */
    }
  }, [state, ready]);

  const toast = useCallback((text: string, opts: Omit<Toast, "id" | "text"> = {}) => {
    const id = uid("toast");
    setToasts((t) => [...t.slice(-2), { id, text, ...opts }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), opts.undo ? 6000 : 3200);
  }, []);
  const dismissToast = useCallback((id: string) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const stateRef = useRef(state);
  stateRef.current = state;

  const mutate = useCallback((fn: (s: AppState) => AppState, log?: Log) => {
    setState((prev) => {
      const next = fn(prev);
      if (!log) return next;
      return {
        ...next,
        activity: [{ id: uid("a"), at: new Date().toISOString(), actorId: log.actorId ?? prev.currentUserId, projectId: log.projectId ?? null, text: log.text }, ...next.activity].slice(0, 300),
      };
    });
  }, []);

  const patch = <T extends { id: string }>(list: T[], id: string, p: Partial<T>) => list.map((x) => (x.id === id ? { ...x, ...p } : x));

  const actions = useMemo(() => {
    const s = () => stateRef.current;
    const me = () => s().currentUserId;
    const pname = (id: string | null | undefined) => byId(s().projects, id)?.name ?? "";
    const snapshot = () => s();
    const restore = (prev: AppState) => setState(prev);

    const addDecision = (st: AppState, d: Omit<Decision, "id" | "number">): AppState => ({
      ...st,
      decisions: [...st.decisions, { ...d, id: uid("d"), number: Math.max(0, ...st.decisions.map((x) => x.number)) + 1 }],
    });

    return {
      ...reportActions(s, mutate, toast, uid),
      /* ── Session ── */
      signIn(email: string, password: string): string | null {
        const u = s().users.find((x) => x.email.toLowerCase() === email.trim().toLowerCase());
        if (!u) return "We couldn't find an account with that email. Check the spelling, or pick a demo account below.";
        if (!u.active) return "This account is deactivated. Ask a workspace admin.";
        if (u.password !== password) return "That password doesn't match. Try again, or use “Forgot password?” to get a reset link.";
        try {
          localStorage.setItem(SESSION_KEY, u.id);
        } catch {
          /* ignore */
        }
        setSession(u.id);
        setState((st) => ({ ...st, currentUserId: u.id }));
        return null;
      },
      /** Start a workspace session without a password: used by platform support access. */
      startSession(userId: string) {
        try {
          localStorage.setItem(SESSION_KEY, userId);
        } catch {
          /* ignore */
        }
        setSession(userId);
        setState((st) => ({ ...st, currentUserId: userId }));
      },
      signOut() {
        try {
          localStorage.removeItem(SESSION_KEY);
        } catch {
          /* ignore */
        }
        setSession(null);
      },
      updateMe(p: Partial<User>) {
        mutate((st) => ({ ...st, users: patch(st.users, st.currentUserId, p) }));
        toast("Profile saved", { tone: "success" });
      },

      /* ── Projects ── */
      createProject(data: {
        name: string;
        clientId: string;
        description: string;
        startVersion: string;
        targetDate: string;
        leadId: string;
        roles: Record<RaciRole, string | null>;
        github: Project["github"];
        resources: Resource[];
        tone: Project["tone"];
      }): string {
        const id = uid("p");
        const relId = uid("r");
        const project: Project = {
          id,
          name: data.name,
          letter: data.name.trim()[0]?.toUpperCase() ?? "P",
          tone: data.tone,
          clientId: data.clientId,
          leadId: data.leadId,
          status: "Active",
          description: data.description,
          vision: "",
          startVersion: data.startVersion,
          roles: data.roles,
          github: data.github,
          resources: data.resources,
          environments: [],
          createdAt: todayISO(),
        };
        const release: Release = { id: relId, projectId: id, version: data.startVersion, name: "First release", phase: "Planning", targetDate: data.targetDate, milestoneId: null, gate: null, evidence: {}, signoffs: [], notes: "", scope: null, measurement: null };
        mutate((st) => ({ ...st, projects: [...st.projects, project], releases: [...st.releases, release] }), { text: `created project ${data.name}`, projectId: id });
        toast(`${data.name} created`, { tone: "success" });
        return id;
      },
      updateProject(id: string, p: Partial<Project>, quiet = false) {
        mutate((st) => ({ ...st, projects: patch(st.projects, id, p) }), quiet ? undefined : { text: "updated project setup", projectId: id });
        if (!quiet) toast("Saved", { tone: "success" });
      },
      assignRole(projectId: string, role: RaciRole, userId: string | null) {
        const u = byId(s().users, userId);
        mutate((st) => ({ ...st, projects: st.projects.map((p) => (p.id === projectId ? { ...p, roles: { ...p.roles, [role]: userId } } : p)) }), { text: userId ? `made ${u?.name} ${role}` : `cleared ${role}`, projectId });
        toast(userId ? `${u?.name} is now ${role}` : `${role} unassigned`);
      },
      syncGithub(projectId: string) {
        const p = byId(s().projects, projectId);
        if (!p?.github.connected) {
          toast("Sync didn't run: this project isn't connected to GitHub. Pick a repository in Setup first.", { tone: "error" });
          return;
        }
        if (!s().integrations.github.connected) {
          toast("Sync didn't run: the workspace's GitHub connection is off. Reconnect it in Settings → Integrations.", { tone: "error" });
          return;
        }
        const exportIdx = p.github.exportPhase ? ITEM_PHASES.indexOf(p.github.exportPhase) : 99;
        let created = 0;
        let next = Math.max(100, ...s().items.filter((i) => i.projectId === projectId && i.github).map((i) => i.github!.number)) + 1;
        mutate(
          (st) => ({
            ...st,
            items: st.items.map((i) => {
              if (i.projectId !== projectId || i.type === "Epic" || i.github || ITEM_PHASES.indexOf(i.phase) < exportIdx) return i;
              created += 1;
              return { ...i, github: { number: next++, state: "open" as const } };
            }),
            projects: patch(st.projects, projectId, { github: { ...p.github, lastSync: new Date().toISOString() } }),
          }),
          { text: `synced with GitHub ${p.github.repo}`, projectId },
        );
        setTimeout(() => toast(created ? `Synced · ${created} new GitHub issue${created === 1 ? "" : "s"} created` : "Synced · everything is up to date", { tone: "success" }), 0);
      },

      /* ── Releases & gates ── */
      addRelease(projectId: string, data: { name: string; targetDate: string; kind: "minor" | "patch" | "major"; milestoneId: string | null }) {
        const version = nextVersion(s(), projectId, data.kind);
        mutate((st) => ({ ...st, releases: [...st.releases, { id: uid("r"), projectId, version, name: data.name || "Untitled", phase: "Planning", targetDate: data.targetDate, milestoneId: data.milestoneId, gate: null, evidence: {}, signoffs: [], notes: "", scope: null, measurement: null }] }), { text: `created release v${version}`, projectId });
        toast(`Release v${version} created`, { tone: "success" });
      },
      updateRelease(id: string, p: Partial<Release>) {
        mutate((st) => ({ ...st, releases: patch(st.releases, id, p) }));
      },
      requestGate(releaseId: string) {
        const r = byId(s().releases, releaseId);
        if (!r) return;
        const k = gateKeeper(s(), r);
        mutate((st) => ({ ...st, releases: patch(st.releases, releaseId, { gate: { requestedAt: todayISO(), requestedBy: st.currentUserId } }) }), { text: `requested approval to leave ${r.phase} for ${pname(r.projectId)} v${r.version}`, projectId: r.projectId });
        toast(`Approval requested from ${k?.role ?? "the gate-keeper"}`);
      },
      attachEvidence(releaseId: string, checkId: string, e: Omit<Evidence, "by" | "at">) {
        mutate((st) => {
          const r = byId(st.releases, releaseId)!;
          return { ...st, releases: patch(st.releases, releaseId, { evidence: { ...r.evidence, [checkId]: { ...e, by: st.currentUserId, at: todayISO() } } }) };
        });
        toast("Evidence attached", { tone: "success" });
      },
      removeEvidence(releaseId: string, checkId: string) {
        mutate((st) => {
          const r = byId(st.releases, releaseId)!;
          const ev = { ...r.evidence };
          delete ev[checkId];
          return { ...st, releases: patch(st.releases, releaseId, { evidence: ev }) };
        });
      },
      approveGate(releaseId: string, note = ""): boolean {
        const st0 = s();
        const r = byId(st0.releases, releaseId);
        if (!r?.gate) return false;
        const k = gateKeeper(st0, r);
        if (!k || k.userId !== st0.currentUserId) {
          toast("Only the gate-keeper can approve this gate", { tone: "error" });
          return false;
        }
        if (gateChecks(st0, r).some((c) => !c.passed)) {
          toast("Every readiness check must pass before approval", { tone: "error" });
          return false;
        }
        const to = nextReleasePhase(r.phase)!;
        mutate(
          (st) =>
            addDecision(
              {
                ...st,
                releases: patch(st.releases, releaseId, {
                  phase: to,
                  gate: null,
                  evidence: {},
                  phaseHistory: [...(r.phaseHistory ?? []), { phase: to, enteredAt: todayISO(), sendBacks: [] }],
                  signoffs: [...r.signoffs, { id: uid("s"), from: r.phase, to, role: k.role, userId: st.currentUserId, at: new Date().toISOString(), outcome: "Approved", note }],
                }),
              },
              { projectId: r.projectId, title: `Release v${r.version} approved to leave ${r.phase}`, rationale: note || "All readiness checks passed.", alternatives: [], decidedBy: st.currentUserId, date: todayISO(), source: "Gate", supersedes: null, supersededBy: null, releaseId, phase: { from: r.phase, to }, notified: gateNotified(st, r.projectId) },
            ),
          { text: `approved ${pname(r.projectId)} v${r.version}: ${r.phase} → ${to}`, projectId: r.projectId },
        );
        toast(`v${r.version} moved to ${to} · recorded as a decision`, { tone: "success" });
        return true;
      },
      sendBackGate(releaseId: string, note: string) {
        const r = byId(s().releases, releaseId);
        if (!r?.gate) return;
        const k = gateKeeper(s(), r);
        mutate(
          (st) =>
            addDecision(
              { ...st, releases: patch(st.releases, releaseId, { gate: null, signoffs: [...r.signoffs, { id: uid("s"), from: r.phase, to: r.phase, role: k!.role, userId: st.currentUserId, at: new Date().toISOString(), outcome: "Sent back", note }] }) },
              { projectId: r.projectId, title: `Release v${r.version} sent back in ${r.phase}`, rationale: note || "Not ready.", alternatives: [], decidedBy: st.currentUserId, date: todayISO(), source: "Gate", supersedes: null, supersededBy: null, releaseId, phase: { from: r.phase, to: r.phase }, notified: gateNotified(st, r.projectId) },
            ),
          { text: `sent back ${pname(r.projectId)} v${r.version} in ${r.phase}`, projectId: r.projectId },
        );
        toast(`Sent back · v${r.version} stays in ${r.phase}`);
      },
      freezeScope(releaseId: string) {
        const r = byId(s().releases, releaseId);
        if (!r) return;
        const ids = s().items.filter((i) => i.releaseId === releaseId && i.type !== "Epic").map((i) => i.id);
        mutate((st) => ({ ...st, releases: patch(st.releases, releaseId, { scope: { frozenAt: todayISO(), by: st.currentUserId, itemIds: ids } }) }), { text: `froze the scope of v${r.version} (${ids.length} items)`, projectId: r.projectId });
        toast(`Scope frozen · ${ids.length} items agreed`, { tone: "success" });
      },

      /* ── Backlog ── */
      addItem(data: Partial<BacklogItem> & { projectId: string; title: string }): string {
        const p = byId(s().projects, data.projectId);
        const prefix = p?.github.prefix || "ITM";
        const nums = s().items.filter((i) => i.projectId === data.projectId).map((i) => Number(i.code.split("-").pop()) || 0);
        const code = `${prefix}-${Math.max(0, ...nums) + 1}`;
        const id = uid("itm");
        const item: BacklogItem = {
          id, code, type: "Feature", description: "", acceptance: [], phase: "Requirements", status: "Todo", priority: "Medium", releaseId: null, ownerId: s().currentUserId,
          epicId: null, personaId: null, kpiId: null, points: null, tags: [], dependsOn: [], source: "Internal", github: null, comments: [], createdAt: todayISO(),
          ...data,
        };
        mutate((st) => ({ ...st, items: [...st.items, item] }), { text: `added ${code} “${data.title}”`, projectId: data.projectId });
        toast(`Added ${code}`, { tone: "success" });
        return id;
      },
      updateItem(id: string, p: Partial<BacklogItem>) {
        const before = byId(s().items, id);
        if (!before) return;
        const next: Partial<BacklogItem> = { ...p };
        if (p.status === "Blocked" && before.status !== "Blocked") next.blockedSince = todayISO();
        if (p.status && p.status !== "Blocked") next.blockedSince = undefined;
        // Status follows the phase; only "Blocked" is set by hand.
        const phase = p.phase ?? before.phase;
        const derived = phase === "Ready for UAT" ? "Done" : phase === "Requirements" ? "Todo" : "In progress";
        if (p.status === "Todo" || p.status === "In progress" || p.status === "Done") next.status = derived;
        if (p.phase && p.phase !== before.phase && !p.status) next.status = before.status === "Blocked" ? "Blocked" : derived;
        // auto-export to GitHub when the item reaches the configured phase
        const proj = byId(s().projects, before.projectId);
        if (p.phase && proj?.github.connected && proj.github.exportPhase && !before.github && ITEM_PHASES.indexOf(p.phase) >= ITEM_PHASES.indexOf(proj.github.exportPhase) && before.type !== "Epic") {
          const max = Math.max(100, ...s().items.filter((i) => i.projectId === before.projectId && i.github).map((i) => i.github!.number));
          next.github = { number: max + 1, state: "open" };
          setTimeout(() => toast(`GitHub issue #${max + 1} created in ${proj.github.repo}`), 0);
        }
        if (p.phase === "Ready for UAT" && before.github) next.github = { ...before.github, state: "closed" };
        const what = p.status ? `set “${before.title}” to ${p.status}` : p.phase ? `moved “${before.title}” to ${p.phase}` : `edited “${before.title}”`;
        const prev = snapshot();
        mutate((st) => ({ ...st, items: patch(st.items, id, next) }), p.status || p.phase || p.releaseId !== undefined ? { text: what, projectId: before.projectId } : undefined);
        // Property changes can be taken back from the toast.
        const undoable = p.phase || p.status || p.ownerId !== undefined || p.releaseId !== undefined || p.priority || p.type || p.epicId !== undefined;
        if (undoable) {
          const label = p.phase
            ? `${before.code} moved to ${p.phase}`
            : p.status
              ? p.status === "Blocked" ? `${before.code} marked blocked` : `${before.code} unblocked`
              : p.ownerId !== undefined
                ? `${before.code} owner changed`
                : p.releaseId !== undefined
                  ? `${before.code} release changed`
                  : `${before.code} updated`;
          toast(label, { undo: () => restore(prev) });
        }
        return () => restore(prev);
      },
      bulkUpdateItems(ids: string[], p: Partial<BacklogItem>) {
        if (!ids.length) return;
        const prev = snapshot();
        const items0 = s().items;
        mutate(
          (st) => ({
            ...st,
            items: st.items.map((i) => {
              if (!ids.includes(i.id)) return i;
              const next: Partial<BacklogItem> = { ...p };
              if (p.phase) next.status = i.status === "Blocked" ? "Blocked" : p.phase === "Ready for UAT" ? "Done" : p.phase === "Requirements" ? "Todo" : "In progress";
              return { ...i, ...next };
            }),
          }),
          { text: `updated ${ids.length} items`, projectId: byId(items0, ids[0])?.projectId },
        );
        const what = p.phase ? `moved to ${p.phase}` : p.ownerId !== undefined ? "reassigned" : p.releaseId !== undefined ? "moved to another release" : p.priority ? `set to ${p.priority}` : "updated";
        toast(`${ids.length} item${ids.length > 1 ? "s" : ""} ${what}`, { undo: () => restore(prev) });
      },
      sendBack(id: string, reason: string) {
        const it = byId(s().items, id);
        if (!it) return;
        mutate(
          (st) => ({
            ...st,
            items: patch(st.items, id, {
              phase: "Development",
              status: "In progress",
              comments: [...it.comments, { id: uid("c"), userId: st.currentUserId, at: new Date().toISOString(), text: `Sent back to Development: ${reason}` }],
            }),
          }),
          { text: `sent “${it.title}” back to Development`, projectId: it.projectId },
        );
        toast("Sent back to Development");
      },
      addComment(id: string, text: string) {
        const it = byId(s().items, id);
        if (!it) return;
        mutate((st) => ({ ...st, items: patch(st.items, id, { comments: [...it.comments, { id: uid("c"), userId: st.currentUserId, at: new Date().toISOString(), text }] }) }));
      },
      deleteItem(id: string) {
        const it = byId(s().items, id);
        const prev = snapshot();
        mutate((st) => ({ ...st, items: st.items.filter((i) => i.id !== id).map((i) => (i.epicId === id ? { ...i, epicId: null } : i)) }), { text: `deleted “${it?.title}”`, projectId: it?.projectId });
        toast(`Deleted ${it?.code}`, { undo: () => restore(prev) });
      },

      /* ── Tasks ── */
      addTask(data: Omit<Task, "id">) {
        mutate((st) => ({ ...st, tasks: [...st.tasks, { ...data, id: uid("t") }] }), { text: `created task “${data.title}”`, projectId: data.projectId });
        toast("Task created", { tone: "success" });
      },
      updateTask(id: string, p: Partial<Task>) {
        const t = byId(s().tasks, id);
        mutate((st) => ({ ...st, tasks: patch(st.tasks, id, p) }), p.status === "Done" ? { text: `completed “${t?.title}”`, projectId: t?.projectId } : undefined);
      },
      deleteTask(id: string) {
        const prev = snapshot();
        mutate((st) => ({ ...st, tasks: st.tasks.filter((t) => t.id !== id) }));
        toast("Task deleted", { undo: () => restore(prev) });
      },

      /* ── Strategy ── */
      updateObjective(id: string, title: string) {
        mutate((st) => ({ ...st, objectives: patch(st.objectives, id, { title }) }));
      },
      addObjective(o: Omit<Objective, "id">) {
        mutate((st) => ({ ...st, objectives: [...st.objectives, { ...o, id: uid("o") }] }), { text: `added objective “${o.title}”`, projectId: o.projectId });
      },
      deleteObjective(id: string) {
        mutate((st) => ({ ...st, objectives: st.objectives.filter((o) => o.id !== id), kpis: st.kpis.map((k) => (k.objectiveId === id ? { ...k, objectiveId: null } : k)) }));
      },
      addKpi(k: Omit<Kpi, "id">) {
        mutate((st) => ({ ...st, kpis: [...st.kpis, { ...k, id: uid("k") }] }), { text: `added KPI “${k.name}”`, projectId: k.projectId });
        toast("KPI added", { tone: "success" });
      },
      updateKpi(id: string, p: Partial<Kpi>) {
        mutate((st) => ({
          ...st,
          kpis: st.kpis.map((k) => {
            if (k.id !== id) return k;
            const next = { ...k, ...p };
            if (p.current !== undefined && Number.isFinite(p.current)) {
              const today = todayISO();
              const hist = (k.history ?? []).filter((x) => x.date !== today);
              next.history = [...hist, { date: today, value: p.current }];
            }
            return next;
          }),
        }));
      },
      addMilestone(m: Omit<Milestone, "id" | "done">) {
        mutate((st) => ({ ...st, milestones: [...st.milestones, { baseline: m.date, ...m, id: uid("m"), done: false }] }), { text: `added milestone “${m.title}”`, projectId: m.projectId });
        toast("Milestone added", { tone: "success" });
      },
      updateMilestone(id: string, p: Partial<Milestone>) {
        const m = byId(s().milestones, id);
        const extra: Partial<Milestone> = { ...(m && !m.baseline && p.date && p.date !== m.date ? { baseline: m.date } : {}), ...(p.done === true ? { doneAt: todayISO() } : p.done === false ? { doneAt: undefined } : {}) };
        mutate((st) => ({ ...st, milestones: patch(st.milestones, id, { ...p, ...extra }) }), p.done ? { text: `completed milestone “${m?.title}”`, projectId: m?.projectId } : undefined);
      },
      deleteMilestone(id: string) {
        const prev = snapshot();
        mutate((st) => ({ ...st, milestones: st.milestones.filter((m) => m.id !== id), releases: st.releases.map((r) => (r.milestoneId === id ? { ...r, milestoneId: null } : r)) }));
        toast("Milestone deleted", { undo: () => restore(prev) });
      },
      addPersona(p: Omit<Persona, "id">) {
        mutate((st) => ({ ...st, personas: [...st.personas, { ...p, id: uid("ps") }] }), { text: `added persona “${p.name}”`, projectId: p.projectId });
      },
      deletePersona(id: string) {
        mutate((st) => ({ ...st, personas: st.personas.filter((p) => p.id !== id), items: st.items.map((i) => (i.personaId === id ? { ...i, personaId: null } : i)) }));
      },
      addStakeholder(p: Omit<Stakeholder, "id">) {
        mutate((st) => ({ ...st, stakeholders: [...st.stakeholders, { ...p, id: uid("sh") }] }), { text: `added stakeholder ${p.name}`, projectId: p.projectId });
      },
      deleteStakeholder(id: string) {
        mutate((st) => ({ ...st, stakeholders: st.stakeholders.filter((x) => x.id !== id) }));
      },

      /* ── Decisions (never edited: superseded) ── */
      recordDecision(d: Omit<Decision, "id" | "number" | "decidedBy" | "date" | "supersededBy">) {
        // Everyone who holds a gate role on the project, plus its lead, is told.
        const notified = d.notified ?? decisionAudience(s(), d.projectId);
        const number = Math.max(0, ...s().decisions.map((x) => x.number)) + 1;
        mutate((st) => {
          let next = addDecision(st, { ...d, notified, decidedBy: st.currentUserId, date: todayISO(), supersededBy: null });
          if (d.supersedes) {
            const newId = next.decisions[next.decisions.length - 1]!.id;
            next = { ...next, decisions: patch(next.decisions, d.supersedes, { supersededBy: newId }) };
          }
          return next;
        }, { text: d.supersedes ? `recorded a decision superseding #${byId(s().decisions, d.supersedes)?.number}` : `recorded decision “${d.title}”`, projectId: d.projectId });
        toast(`Decision #${number} recorded · ${notified.length} ${notified.length === 1 ? "person" : "people"} notified`, { tone: "success" });
      },

      /* ── Requirement indicators ── */
      validateItem(id: string, which: "req" | "ac", as: "po" | "client", on: boolean, clientName?: string) {
        const it = byId(s().items, id);
        if (!it) return;
        const key = which === "req" ? "reqValidation" : "acValidation";
        const cur = { ...(it[key] ?? {}) };
        if (on) cur[as] = { by: as === "po" ? s().currentUserId : clientName ?? "Client", at: todayISO() };
        else delete cur[as];
        const prev = snapshot();
        const what = `${which === "req" ? "requirement" : "acceptance criteria"} for ${it.code}`;
        mutate((st) => ({ ...st, items: patch(st.items, id, { [key]: cur } as Partial<BacklogItem>) }), { text: `${on ? "validated" : "withdrew validation of"} ${what}${as === "client" ? " in the client portal" : ""}`, projectId: it.projectId, actorId: as === "client" ? `client:${clientName ?? "Client"}` : undefined });
        toast(`${on ? "Validated" : "Validation withdrawn"}: ${what}`, { undo: () => restore(prev) });
      },
      setReadyOverride(id: string, v: boolean | undefined) {
        const prev = snapshot();
        mutate((st) => ({ ...st, items: st.items.map((i) => (i.id === id ? { ...i, readyOverride: v } : i)) }));
        toast(v === undefined ? "Readiness follows the rule again" : `Marked ${v ? "ready" : "not ready"} by hand`, { undo: () => restore(prev) });
      },

      /* ── Client portal (actions taken by the client) ── */
      clientSignoffUat(releaseId: string, approve: boolean, comment: string, contact: string) {
        const r = byId(s().releases, releaseId);
        if (!r) return;
        const actorId = `client:${contact}`;
        mutate((st) => {
          let next: AppState = st;
          if (approve) next = { ...next, releases: patch(next.releases, releaseId, { evidence: { ...r.evidence, "uat-signoff": { url: "portal", note: `Signed off in the client portal by ${contact}${comment ? `: “${comment}”` : ""}`, by: actorId, at: new Date().toISOString() } } }) };
          next = addDecision(next, { projectId: r.projectId, title: approve ? `Client approved UAT for v${r.version}` : `Client returned v${r.version} from UAT`, rationale: comment || (approve ? "Accepted as delivered." : "Changes requested."), alternatives: [], decidedBy: actorId, date: todayISO(), source: "Client", supersedes: null, supersededBy: null, releaseId, notified: [] });
          return next;
        }, { text: approve ? `signed off UAT for v${r.version} in the client portal` : `returned v${r.version} from UAT: “${comment}”`, projectId: r.projectId, actorId });
        toast(approve ? "Sign-off sent. The project team has been notified." : "Feedback sent to the project team.", { tone: "success" });
      },
      clientRequest(projectId: string, title: string, description: string, contact: string) {
        const p = byId(s().projects, projectId);
        if (!p) return;
        const prefix = p.github.prefix || p.letter;
        const n = Math.max(0, ...s().items.filter((i) => i.projectId === projectId).map((i) => Number(i.code.split("-").pop()) || 0)) + 1;
        const item: BacklogItem = { id: uid("itm"), projectId, code: `${prefix}-${n}`, type: "Feature", title, description, acceptance: [], phase: "Requirements", status: "Todo", priority: "Medium", releaseId: null, ownerId: p.roles["Product Owner"] ?? p.leadId, epicId: null, personaId: null, kpiId: null, points: null, tags: [], dependsOn: [], source: "Client request", github: null, comments: [], createdAt: todayISO(), reqValidation: { client: { by: contact, at: todayISO() } } };
        mutate((st) => ({ ...st, items: [...st.items, item] }), { text: `raised a request “${title}” in the client portal`, projectId, actorId: `client:${contact}` });
        toast("Request sent. It's now in the project backlog.", { tone: "success" });
      },
      portalSeen(clientId: string) {
        mutate((st) => ({ ...st, clients: patch(st.clients, clientId, { portal: { ...byId(st.clients, clientId)!.portal, lastSeen: new Date().toISOString() } }) }));
      },

      /* ── RAID ── */
      addRaid(data: Omit<RaidEntry, "id" | "status">) {
        mutate((st) => ({ ...st, raid: [...st.raid, { raisedAt: todayISO(), ...data, id: uid("rd"), status: "Open" }] }), { text: `logged ${data.type.toLowerCase()} “${data.title}”`, projectId: data.projectId });
        toast(`${data.type} logged`, { tone: "success" });
      },
      updateRaid(id: string, p: Partial<RaidEntry>) {
        mutate((st) => ({ ...st, raid: patch(st.raid, id, p) }));
      },

      /* ── Reports (Draft desk) ── */
      saveReport(r: Omit<Report, "id" | "createdAt" | "sentAt" | "authorId" | "status">): string {
        const id = uid("rep");
        mutate((st) => ({ ...st, reports: [{ ...r, id, status: "Draft", createdAt: todayISO(), sentAt: null, authorId: st.currentUserId }, ...st.reports] }), { text: `drafted “${r.title}”`, projectId: r.projectId });
        toast("Draft saved", { tone: "success" });
        return id;
      },
      updateReport(id: string, p: Partial<Report>) {
        mutate((st) => ({ ...st, reports: patch(st.reports, id, p) }));
      },
      sendReport(id: string) {
        const r = byId(s().reports, id);
        mutate((st) => ({ ...st, reports: patch(st.reports, id, { status: "Sent", sentAt: todayISO() }) }), { text: `sent “${r?.title}”`, projectId: r?.projectId });
        toast("Sent · the report is now locked", { tone: "success" });
      },

      /* ── Clients ── */
      addClient(data: Omit<Client, "id" | "portal">): string {
        const id = uid("c");
        mutate((st) => ({ ...st, clients: [...st.clients, { ...data, id, portal: { enabled: false, issuedAt: null } }] }), { text: `added client ${data.name}` });
        toast(`${data.name} added`, { tone: "success" });
        return id;
      },
      updateClient(id: string, p: Partial<Client>, quiet = false) {
        mutate((st) => ({ ...st, clients: patch(st.clients, id, p) }));
        if (!quiet) toast("Saved", { tone: "success" });
      },

      /* ── Team ── */
      addUser(u: Omit<User, "id" | "active" | "password" | "tone">) {
        const tones = ["blue", "green", "orange", "pink", "purple", "yellow"] as const;
        mutate((st) => ({ ...st, users: [...st.users, { ...u, id: uid("u"), active: true, password: "demo1234", tone: tones[st.users.length % tones.length]! }] }), { text: `invited ${u.name}` });
        toast(`Invitation sent to ${u.email}`, { tone: "success" });
      },
      updateUser(id: string, p: Partial<User>) {
        mutate((st) => ({ ...st, users: patch(st.users, id, p) }));
      },

      /* ── Workspace ── */
      updateWorkspace(p: Partial<AppState["workspace"]>) {
        mutate((st) => ({ ...st, workspace: { ...st.workspace, ...p } }));
        toast("Saved", { tone: "success" });
      },
      setIntegration<K extends keyof AppState["integrations"]>(key: K, p: Partial<AppState["integrations"][K]>) {
        mutate((st) => ({ ...st, integrations: { ...st.integrations, [key]: { ...st.integrations[key], ...p } } }));
      },
      updateRule(id: string, p: Partial<Rule>) {
        mutate((st) => ({ ...st, rules: patch(st.rules, id, p) }));
      },
      addRule(r: Omit<Rule, "id">) {
        mutate((st) => ({ ...st, rules: [...st.rules, { ...r, id: uid("ru") }] }));
        toast("Rule created · off until you switch it on");
      },
      deleteRule(id: string) {
        mutate((st) => ({ ...st, rules: st.rules.filter((r) => r.id !== id) }));
      },
      useAi(n = 1) {
        mutate((st) => ({ ...st, integrations: { ...st.integrations, ai: { ...st.integrations.ai, used: st.integrations.ai.used + n } } }));
      },
      markNotificationsRead() {
        mutate((st) => ({ ...st, readNotificationsAt: new Date().toISOString() }));
      },
      reset() {
        setState({ ...createSeed(), currentUserId: s().currentUserId });
        toast("Demo data reset");
      },
    };
  }, [mutate, toast]);

  return { state, ready, session, actions, toasts, toast, dismissToast };
}

type Store = ReturnType<typeof useAppStore>;
const StoreContext = createContext<Store | null>(null);

/** Project lead plus everyone holding a gate role, minus the person acting. */
function gateNotified(st: AppState, projectId: string | null): string[] {
  return decisionAudience(st, projectId);
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const store = useAppStore();
  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside <StoreProvider>");
  return ctx;
}

export function useMe() {
  const { state } = useStore();
  return byId(state.users, state.currentUserId)!;
}
