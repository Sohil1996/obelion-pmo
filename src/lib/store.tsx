"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createSeed, SEED_VERSION } from "./seed";
import { todayISO } from "./dates";
import { byId, nextPhase } from "./selectors";
import type {
  AppState,
  BacklogItem,
  Client,
  GateRole,
  Kpi,
  Milestone,
  Project,
  RaidEntry,
  Release,
  Task,
} from "./types";

const STORAGE_KEY = "obelion-pmo:state";

const uid = (p: string) =>
  `${p}-${typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID().slice(0, 8) : Math.random().toString(36).slice(2, 10)}`;

type Log = { text: string; projectId?: string | null };

function useAppStore() {
  const [state, setState] = useState<AppState>(createSeed);
  const [ready, setReady] = useState(false);
  const [toasts, setToasts] = useState<{ id: string; text: string }[]>([]);

  // Load the saved copy once in the browser.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as AppState;
        if (saved.version === SEED_VERSION) setState(saved);
      }
    } catch {
      /* storage unavailable: run on seed data */
    }
    setReady(true);
  }, []);

  // Save every change.
  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* ignore quota / private mode */
    }
  }, [state, ready]);

  const toast = useCallback((text: string) => {
    const id = uid("toast");
    setToasts((t) => [...t, { id, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200);
  }, []);

  const stateRef = useRef(state);
  stateRef.current = state;

  const mutate = useCallback((fn: (s: AppState) => AppState, log?: Log) => {
    setState((prev) => {
      const next = fn(prev);
      if (!log) return next;
      return {
        ...next,
        activity: [
          { id: uid("a"), at: new Date().toISOString(), actorId: prev.currentUserId, projectId: log.projectId ?? null, text: log.text },
          ...next.activity,
        ].slice(0, 200),
      };
    });
  }, []);

  const patchList = <T extends { id: string }>(list: T[], id: string, patch: Partial<T>) =>
    list.map((x) => (x.id === id ? { ...x, ...patch } : x));

  const actions = useMemo(() => {
    const s = () => stateRef.current;
    const projectName = (id: string | null | undefined) => byId(s().projects, id)?.name ?? "";

    return {
      /* Gates */
      requestGate(releaseId: string) {
        const r = byId(s().releases, releaseId);
        const to = r && nextPhase(r.phase);
        if (!r || !to) return;
        mutate(
          (st) => ({ ...st, releases: patchList(st.releases, releaseId, { gate: { to, requestedAt: todayISO(), requestedBy: st.currentUserId } }) }),
          { text: `requested the ${to} gate for ${projectName(r.projectId)} v${r.version}`, projectId: r.projectId },
        );
        toast(`Requested approval to move v${r.version} to ${to}`);
      },
      approveGate(releaseId: string) {
        const r = byId(s().releases, releaseId);
        if (!r?.gate) return;
        const to = r.gate.to;
        mutate(
          (st) => ({ ...st, releases: patchList(st.releases, releaseId, { phase: to, gate: null }) }),
          { text: `approved the ${to} gate for ${projectName(r.projectId)} v${r.version}`, projectId: r.projectId },
        );
        toast(`v${r.version} moved to ${to}`);
      },
      rejectGate(releaseId: string) {
        const r = byId(s().releases, releaseId);
        if (!r?.gate) return;
        mutate(
          (st) => ({ ...st, releases: patchList(st.releases, releaseId, { gate: null }) }),
          { text: `sent back the ${r.gate.to} gate for ${projectName(r.projectId)} v${r.version}`, projectId: r.projectId },
        );
        toast(`Gate sent back; v${r.version} stays in ${r.phase}`);
      },
      addRelease(data: Omit<Release, "id" | "gate" | "phase">) {
        mutate((st) => ({ ...st, releases: [...st.releases, { ...data, id: uid("r"), phase: "Requirements", gate: null }] }), {
          text: `created release v${data.version}`,
          projectId: data.projectId,
        });
        toast(`Release v${data.version} created`);
      },
      updateRelease(id: string, patch: Partial<Release>) {
        mutate((st) => ({ ...st, releases: patchList(st.releases, id, patch) }));
      },

      /* Backlog */
      addItem(data: Omit<BacklogItem, "id" | "code">) {
        const p = byId(s().projects, data.projectId);
        const count = s().items.filter((i) => i.projectId === data.projectId).length + 1;
        const code = `${p?.github.prefix || "ITM"}-${String(count).padStart(3, "0")}`;
        mutate((st) => ({ ...st, items: [...st.items, { ...data, id: uid("itm"), code }] }), {
          text: `added “${data.title}”`,
          projectId: data.projectId,
        });
        toast(`Added ${code}`);
      },
      updateItem(id: string, patch: Partial<BacklogItem>) {
        const before = byId(s().items, id);
        if (!before) return;
        const next = { ...patch };
        if (patch.status === "Blocked" && before.status !== "Blocked") next.blockedSince = todayISO();
        if (patch.status && patch.status !== "Blocked") next.blockedSince = undefined;
        if (patch.phase === "Released") next.status = "Done";
        const what = patch.status
          ? `set “${before.title}” to ${patch.status}`
          : patch.phase
            ? `moved “${before.title}” to ${patch.phase}`
            : `edited “${before.title}”`;
        mutate((st) => ({ ...st, items: patchList(st.items, id, next) }), { text: what, projectId: before.projectId });
      },
      deleteItem(id: string) {
        const it = byId(s().items, id);
        mutate((st) => ({ ...st, items: st.items.filter((i) => i.id !== id) }), { text: `deleted “${it?.title}”`, projectId: it?.projectId });
        toast("Item deleted");
      },

      /* Tasks */
      addTask(data: Omit<Task, "id">) {
        mutate((st) => ({ ...st, tasks: [...st.tasks, { ...data, id: uid("t") }] }), { text: `created task “${data.title}”`, projectId: data.projectId });
        toast("Task created");
      },
      updateTask(id: string, patch: Partial<Task>) {
        const t = byId(s().tasks, id);
        mutate((st) => ({ ...st, tasks: patchList(st.tasks, id, patch) }), patch.status === "Done" ? { text: `completed “${t?.title}”`, projectId: t?.projectId } : undefined);
      },
      deleteTask(id: string) {
        mutate((st) => ({ ...st, tasks: st.tasks.filter((t) => t.id !== id) }));
        toast("Task deleted");
      },

      /* Milestones */
      addMilestone(data: Omit<Milestone, "id" | "done">) {
        mutate((st) => ({ ...st, milestones: [...st.milestones, { ...data, id: uid("m"), done: false }] }), { text: `added milestone “${data.title}”`, projectId: data.projectId });
        toast("Milestone added");
      },
      updateMilestone(id: string, patch: Partial<Milestone>) {
        const m = byId(s().milestones, id);
        mutate((st) => ({ ...st, milestones: patchList(st.milestones, id, patch) }), patch.done ? { text: `completed milestone “${m?.title}”`, projectId: m?.projectId } : undefined);
      },
      deleteMilestone(id: string) {
        mutate((st) => ({ ...st, milestones: st.milestones.filter((m) => m.id !== id) }));
      },

      /* KPIs */
      updateKpi(id: string, patch: Partial<Kpi>) {
        const k = byId(s().kpis, id);
        mutate((st) => ({ ...st, kpis: patchList(st.kpis, id, patch) }), { text: `updated KPI “${k?.name}”`, projectId: k?.projectId });
      },
      addKpi(data: Omit<Kpi, "id">) {
        mutate((st) => ({ ...st, kpis: [...st.kpis, { ...data, id: uid("k") }] }), { text: `added KPI “${data.name}”`, projectId: data.projectId });
        toast("KPI added");
      },
      linkObjective(objectiveId: string, kpiId: string) {
        mutate((st) => ({
          ...st,
          objectives: st.objectives.map((o) => (o.id === objectiveId ? { ...o, kpiIds: Array.from(new Set([...o.kpiIds, kpiId])) } : o)),
        }));
      },

      /* Projects & roles */
      assignRole(projectId: string, role: GateRole, userId: string | null) {
        const u = byId(s().users, userId);
        mutate(
          (st) => ({ ...st, projects: st.projects.map((p) => (p.id === projectId ? { ...p, roles: { ...p.roles, [role]: userId } } : p)) }),
          { text: userId ? `made ${u?.name} ${role}` : `cleared ${role}`, projectId },
        );
        toast(userId ? `${u?.name} is now ${role}` : `${role} unassigned`);
      },
      updateProject(id: string, patch: Partial<Project>) {
        mutate((st) => ({ ...st, projects: patchList(st.projects, id, patch) }), { text: "updated project settings", projectId: id });
        toast("Saved");
      },

      /* RAID */
      addRaid(data: Omit<RaidEntry, "id" | "status">) {
        mutate((st) => ({ ...st, raid: [...st.raid, { ...data, id: uid("rd"), status: "Open" }] }), { text: `logged ${data.type.toLowerCase()} “${data.title}”`, projectId: data.projectId });
        toast(`${data.type} logged`);
      },
      updateRaid(id: string, patch: Partial<RaidEntry>) {
        mutate((st) => ({ ...st, raid: patchList(st.raid, id, patch) }));
      },

      /* Clients */
      addClient(data: Omit<Client, "id">) {
        const id = uid("c");
        mutate((st) => ({ ...st, clients: [...st.clients, { ...data, id }] }), { text: `added client ${data.name}` });
        toast(`${data.name} added`);
        return id;
      },
      updateClient(id: string, patch: Partial<Client>) {
        mutate((st) => ({ ...st, clients: patchList(st.clients, id, patch) }));
        toast("Saved");
      },

      reset() {
        setState(createSeed());
        toast("Demo data reset");
      },
    };
  }, [mutate, toast]);

  return { state, ready, actions, toasts, toast };
}

type Store = ReturnType<typeof useAppStore>;
const StoreContext = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const store = useAppStore();
  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside <StoreProvider>");
  return ctx;
}
