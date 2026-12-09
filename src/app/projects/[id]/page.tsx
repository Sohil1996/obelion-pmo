"use client";

import Link from "next/link";
import { useParams, usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useState } from "react";
import { CircleGauge, Columns3, Gavel, ListTodo, Plus, Rocket, Settings2, ShieldAlert, Target, UsersRound, Waypoints } from "lucide-react";
import { Page } from "@/components/shell";
import { Avatar, Button, Chip, EmptyState, ProjectIcon, Select, StatusTag, Tabs, Tag, type TabDef } from "@/components/ui";
import { ItemDrawer } from "@/components/item-drawer";
import { Kanban } from "@/components/kanban";
import { DecisionLog } from "@/components/decision-log";
import { OverviewTab } from "@/components/project/overview";
import { StrategyTab } from "@/components/project/strategy";
import { BacklogTab } from "@/components/project/backlog";
import { ReleasesTab } from "@/components/project/releases";
import { PeopleTab, RaidTab, RoadmapTab, SetupTab } from "@/components/project/tabs-more";
import { useMe, useStore } from "@/lib/store";
import { formatDate } from "@/lib/dates";
import { byId, healthTone, nextRelease, projectStats, releaseDaysLate } from "@/lib/selectors";
import { ITEM_PHASES, RACI_ROLES, type ItemPhase } from "@/lib/types";

const TABS = ["overview", "strategy", "roadmap", "backlog", "board", "releases", "raid", "decisions", "people", "setup"] as const;
type TabId = (typeof TABS)[number];

function ProjectView() {
  const { id } = useParams<{ id: string }>();
  const search = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const { state } = useStore();
  const project = byId(state.projects, id);

  const setQuery = useCallback(
    (patch: Record<string, string | null>) => {
      const p = new URLSearchParams(search.toString());
      for (const [k, v] of Object.entries(patch)) {
        if (v === null) p.delete(k);
        else p.set(k, v);
      }
      const qs = p.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [search, pathname, router],
  );

  if (!project) {
    return (
      <Page crumbs={[{ label: "Projects", href: "/projects" }, { label: "Not found" }]}>
        <EmptyState title="Project not found" body="It may have been removed, or the link is wrong." action={<Link href="/projects" className="text-link hover:underline">All projects</Link>} />
      </Page>
    );
  }

  const raw = search.get("tab");
  const tab: TabId = (TABS as readonly string[]).includes(raw ?? "") ? (raw as TabId) : "overview";
  const go = (t: string, extra?: string) => {
    const patch: Record<string, string | null> = { tab: t === "overview" ? null : t, release: null, status: null };
    if (extra) {
      const [k, v] = extra.split("=");
      patch[k!] = v!;
    }
    setQuery(patch);
  };
  const openItem = (itemId: string) => setQuery({ item: itemId });

  const st = projectStats(state, project.id);
  const rel = nextRelease(state, project.id);
  const client = byId(state.clients, project.clientId);
  const lead = byId(state.users, project.leadId);
  const items = state.items.filter((i) => i.projectId === project.id);
  const count = (fn: (x: { projectId: string }) => boolean, list: { projectId: string }[]) => list.filter(fn).length;

  const tabs: TabDef<TabId>[] = [
    { id: "overview", label: "Overview", icon: <CircleGauge size={15} /> },
    { id: "strategy", label: "Strategy", icon: <Target size={15} /> },
    { id: "roadmap", label: "Roadmap", icon: <Waypoints size={15} />, count: count((m) => m.projectId === project.id, state.milestones) },
    { id: "backlog", label: "Backlog", icon: <ListTodo size={15} />, count: items.filter((i) => i.type !== "Epic").length },
    { id: "board", label: "Board", icon: <Columns3 size={15} /> },
    { id: "releases", label: "Releases", icon: <Rocket size={15} />, count: count((r) => r.projectId === project.id, state.releases) },
    { id: "raid", label: "RAID", icon: <ShieldAlert size={15} />, count: st.openRaid.length },
    { id: "decisions", label: "Decisions", icon: <Gavel size={15} />, count: state.decisions.filter((d) => d.projectId === project.id && !d.supersededBy).length },
    { id: "people", label: "People", icon: <UsersRound size={15} />, count: RACI_ROLES.filter((r) => project.roles[r]).length },
    { id: "setup", label: "Setup", icon: <Settings2 size={15} /> },
  ];

  return (
    <Page
      crumbs={[{ label: "Projects", href: "/projects" }, { label: project.name }]}
      width="wide"
      skeleton="project"
      projectId={project.id}
    >
      <header className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-4">
          <ProjectIcon letter={project.letter} tone={project.tone} size={44} />
          <div className="min-w-0 flex-1">
            <h1 className="text-[28px] font-bold leading-tight tracking-[-0.02em]">{project.name}</h1>
            <p className="mt-0.5 truncate text-[14px] text-muted">{project.description}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px]">
          <StatusTag status={project.status} />
          {client && <Link href={`/clients/${client.id}`} className="text-muted hover:text-text">{client.name}</Link>}
          {lead && <span className="flex items-center gap-1.5 text-muted"><Avatar name={lead.name} tone={lead.tone} size={18} />{lead.name}</span>}
          <span className="flex items-center gap-1.5 text-muted" title="Average of: items not overdue, not blocked, KPIs on target, gate roles filled">
            Health <Tag tone={healthTone(st.health)}>{st.health}%</Tag>
          </span>
          {rel && (
            <button type="button" onClick={() => go("releases", `release=${rel.id}`)} className="text-muted hover:text-text">
              Next: v{rel.version} · {rel.phase} · {formatDate(rel.targetDate)}
              {releaseDaysLate(rel) > 0 && <span className="text-tone-red"> · {releaseDaysLate(rel)}d late</span>}
            </button>
          )}
        </div>
      </header>

      <Tabs<TabId> label="Project sections" value={tab} onChange={(t) => go(t)} tabs={tabs} className="-mb-3" />

      <div key={tab} className="anim-enter">
        {tab === "overview" && <OverviewTab project={project} go={go} />}
        {tab === "strategy" && <StrategyTab project={project} openItem={openItem} />}
        {tab === "roadmap" && <RoadmapTab project={project} />}
        {tab === "backlog" && <BacklogTab key={search.get("status") ?? ""} project={project} openItem={openItem} initial={search.get("status") ? { status: search.get("status")! } : undefined} />}
        {tab === "board" && <BoardTab projectId={project.id} openItem={openItem} />}
        {tab === "releases" && <ReleasesTab project={project} selected={search.get("release")} onSelect={(r) => setQuery({ release: r })} openItem={openItem} />}
        {tab === "raid" && <RaidTab project={project} />}
        {tab === "decisions" && <DecisionLog projectId={project.id} />}
        {tab === "people" && <PeopleTab project={project} />}
        {tab === "setup" && <SetupTab project={project} />}
      </div>

      <ItemDrawer itemId={search.get("item")} onClose={() => setQuery({ item: null })} />
    </Page>
  );
}

function BoardTab({ projectId, openItem }: { projectId: string; openItem: (id: string) => void }) {
  const { state, actions } = useStore();
  const me = useMe();
  const [release, setRelease] = useState("all");
  const [mine, setMine] = useState(false);
  const items = state.items.filter((i) => i.projectId === projectId && i.type !== "Epic" && (release === "all" || (release === "none" ? !i.releaseId : i.releaseId === release)) && (!mine || i.ownerId === me.id));
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Select aria-label="Release" value={release} onChange={(e) => setRelease(e.target.value)} className="w-auto">
          <option value="all">All releases</option>
          <option value="none">Unplanned</option>
          {state.releases.filter((r) => r.projectId === projectId).map((r) => <option key={r.id} value={r.id}>v{r.version} {r.name}</option>)}
        </Select>
        <Chip on={mine} onClick={() => setMine((m) => !m)}>Mine</Chip>
        <span className="flex-1 text-right text-[13px] text-muted">Drag a card to change its phase. Items reaching the GitHub export phase become issues.</span>
      </div>
      <Kanban
        lanes={ITEM_PHASES.map((p) => ({ id: p, label: p, items: items.filter((i) => i.phase === p) }))}
        onMove={(itemId, lane) => {
          const it = byId(state.items, itemId);
          if (it && it.phase !== lane) actions.updateItem(itemId, { phase: lane as ItemPhase });
        }}
        onOpen={openItem}
      />
      <Button variant="ghost" size="sm" className="self-start" onClick={() => {
        const id = actions.addItem({ projectId, title: "Untitled item" });
        openItem(id);
      }}>
        <Plus size={13} /> New item
      </Button>
    </div>
  );
}

export default function ProjectPage() {
  return (
    <Suspense>
      <ProjectView />
    </Suspense>
  );
}
