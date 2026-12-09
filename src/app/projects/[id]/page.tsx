"use client";

import Link from "next/link";
import { useParams, usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Page } from "@/components/shell";
import { EmptyState, ProjectIcon, PropertyList, StatusTag, Tabs, Avatar } from "@/components/ui";
import { OverviewTab } from "@/components/project/overview";
import { BacklogTab } from "@/components/project/backlog";
import { KpisTab, MilestonesTab, PeopleTab, RaidTab, ReleasesTab, SettingsTab } from "@/components/project/tabs-more";
import { useStore } from "@/lib/store";
import { formatDate } from "@/lib/dates";
import { byId, nextRelease, projectStats, releaseDaysLate } from "@/lib/selectors";
import { GATE_ROLES } from "@/lib/types";

const TAB_IDS = ["overview", "backlog", "milestones", "releases", "raid", "kpis", "people", "settings"] as const;
type TabId = (typeof TAB_IDS)[number];

function ProjectView() {
  const { id } = useParams<{ id: string }>();
  const search = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const { state } = useStore();
  const project = byId(state.projects, id);

  if (!project) {
    return (
      <Page crumbs={[{ label: "Projects" }, { label: "Not found" }]}>
        <EmptyState title="Project not found" body="It may have been removed, or the link is wrong." action={<Link href="/" className="text-link hover:underline">Go home</Link>} />
      </Page>
    );
  }

  const raw = search.get("tab");
  const tab: TabId = (TAB_IDS as readonly string[]).includes(raw ?? "") ? (raw as TabId) : "overview";
  const setTab = (t: TabId) => router.replace(t === "overview" ? pathname : `${pathname}?tab=${t}`, { scroll: false });

  const st = projectStats(state, project.id);
  const rel = nextRelease(state, project.id);
  const client = byId(state.clients, project.clientId);
  const lead = byId(state.users, project.leadId);
  const late = rel ? releaseDaysLate(rel) : 0;
  const milestones = state.milestones.filter((m) => m.projectId === project.id).length;
  const releases = state.releases.filter((r) => r.projectId === project.id).length;

  return (
    <Page crumbs={[{ label: "Projects" }, { label: project.name }]}>
      <div className="flex flex-col gap-4">
        <ProjectIcon letter={project.letter} tone={project.tone} size={56} />
        <div>
          <h1 className="text-[32px] font-bold leading-tight tracking-[-0.02em] sm:text-4xl">{project.name}</h1>
          <p className="mt-1.5 text-base text-muted">{project.description}</p>
        </div>
        <PropertyList
          rows={[
            { label: "Status", value: <StatusTag status={project.status} /> },
            { label: "Client", value: client ? <Link href={`/clients/${client.id}`} className="hover:underline">{client.name}</Link> : "—" },
            { label: "Lead", value: lead ? <span className="flex items-center gap-2"><Avatar name={lead.name} tone={lead.tone} size={20} />{lead.name}</span> : "—" },
            {
              label: "Repository",
              value: project.github.repo ? (
                <a href={`https://github.com/${project.github.repo}`} target="_blank" rel="noreferrer" className="text-link hover:underline">{project.github.repo}</a>
              ) : (
                <button type="button" onClick={() => setTab("settings")} className="text-muted hover:text-text hover:underline">Connect a repository</button>
              ),
            },
            {
              label: "Next release",
              value: rel ? (
                <span>
                  v{rel.version} · target {formatDate(rel.targetDate)}
                  {late > 0 && <span className="text-tone-red"> · {late} days late</span>}
                </span>
              ) : (
                <span className="text-muted">None planned</span>
              ),
            },
            { label: "Health", value: <span title="Average of: share of items not overdue, not blocked, KPIs on target, and gate roles filled">{st.health}%<span className="ml-2 text-xs text-muted">overdue, blocked, KPIs and roles</span></span> },
          ]}
        />
      </div>

      <div className="-mb-2">
        <Tabs<TabId>
          label="Project sections"
          value={tab}
          onChange={setTab}
          tabs={[
            { id: "overview", label: "Overview" },
            { id: "backlog", label: "Backlog", count: st.total },
            { id: "milestones", label: "Milestones", count: milestones },
            { id: "releases", label: "Releases", count: releases },
            { id: "raid", label: "RAID", count: st.openRaid.length },
            { id: "kpis", label: "KPIs", count: st.kpis.length },
            { id: "people", label: "People", count: GATE_ROLES.filter((r) => project.roles[r]).length },
            { id: "settings", label: "Settings" },
          ]}
        />
      </div>

      {tab === "overview" && <OverviewTab project={project} />}
      {tab === "backlog" && <BacklogTab key={search.get("phase") ?? "all"} project={project} initialPhase={search.get("phase")} focusItem={search.get("item")} />}
      {tab === "milestones" && <MilestonesTab project={project} />}
      {tab === "releases" && <ReleasesTab project={project} />}
      {tab === "raid" && <RaidTab project={project} />}
      {tab === "kpis" && <KpisTab project={project} />}
      {tab === "people" && <PeopleTab project={project} />}
      {tab === "settings" && <SettingsTab project={project} />}
    </Page>
  );
}

export default function ProjectPage() {
  return (
    <Suspense>
      <ProjectView />
    </Suspense>
  );
}
