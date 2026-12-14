"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Archive, CalendarClock, ChevronRight, Clock, ListChecks, Lock, Search, Settings2, Star } from "lucide-react";
import { Page } from "@/components/shell";
import { Button, cx, EmptyState, Input, PageHeader, Tag } from "@/components/ui";
import { useStore } from "@/lib/store";
import { useReporting } from "@/lib/use-reporting";
import type { Audience, ReportTemplate } from "@/lib/report-types";
import { AudienceTag, defaultScope, scopeLabel, viewHref } from "@/components/reports/common";
import { relative } from "@/lib/dates";

const GROUPS: { a: Audience; title: string; lead: string }[] = [
  { a: "Executive", title: "For leadership", lead: "Portfolio health and the decisions leadership needs to make" },
  { a: "PMO", title: "For the PMO", lead: "Process, compliance and what needs intervention" },
  { a: "Team", title: "For delivery teams", lead: "Releases and projects, item by item" },
  { a: "Client", title: "For clients", lead: "Progress against the agreed dates, and what we need from them" },
];

export default function ReportsLibrary() {
  const { state, actions } = useStore();
  const rep = useReporting();
  const [q, setQ] = useState("");
  const live = rep.templates.filter((t) => t.status === "published");
  const match = (t: ReportTemplate) => !q || `${t.name} ${t.description} ${t.question} ${t.audiences.join(" ")}`.toLowerCase().includes(q.toLowerCase());
  const favs = live.filter((t) => rep.prefs.favourites.includes(t.id) && match(t));
  const recent = rep.prefs.recent.filter((r) => live.some((t) => t.id === r.templateId)).slice(0, 4);
  const sentCount = state.sentReports.length;
  const mySchedules = state.reportSchedules.filter((s) => s.ownerId === state.currentUserId).length;
  const results = useMemo(() => live.filter(match), [live, q]); // eslint-disable-line react-hooks/exhaustive-deps

  const card = (t: ReportTemplate) => {
    const locked = rep.locked(t);
    const fav = rep.prefs.favourites.includes(t.id);
    const scope = defaultScope(state, t, rep.role);
    const inner = (
      <>
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-semibold">{t.name}</span>
              {!t.system && <Tag tone="blue">{t.replaces ? "Adjusted" : "Custom"}</Tag>}
              {locked && (
                <Tag>
                  <Lock size={11} /> Not in plan
                </Tag>
              )}
            </div>
            <p className="mt-1 text-[13px] text-muted">{t.description}</p>
          </div>
        </div>
        <p className="text-[13px]">
          <span className="text-muted">Answers: </span>
          {t.question}
        </p>
        <div className="mt-auto flex flex-wrap items-center gap-1">
          {t.audiences.map((a) => (
            <AudienceTag key={a} a={a} />
          ))}
          <span className="ml-auto text-xs text-faint">{t.scopes.map((s) => s[0]!.toUpperCase() + s.slice(1)).join(" · ")}</span>
        </div>
      </>
    );
    return (
      <div key={t.id} className="group relative">
        {locked ? (
          <div className="flex h-full flex-col gap-2.5 rounded-lg border border-dashed border-line p-4 opacity-70" title={`Available on a higher plan than ${rep.planName}. Ask your workspace owner.`}>
            {inner}
          </div>
        ) : (
          <Link href={viewHref(t.id, scope)} className="press flex h-full flex-col gap-2.5 rounded-lg border border-line p-4 hover:bg-hover">
            {inner}
          </Link>
        )}
        {!locked && (
          <button type="button" aria-label={fav ? `Remove ${t.name} from favourites` : `Add ${t.name} to favourites`} aria-pressed={fav} onClick={() => actions.toggleFavourite(t.id)} className={cx("absolute right-2 top-2 flex size-7 items-center justify-center rounded hover:bg-active", fav ? "text-tone-yellow" : "text-faint opacity-0 group-hover:opacity-100 focus:opacity-100")}>
            <Star size={15} fill={fav ? "currentColor" : "none"} />
          </button>
        )}
      </div>
    );
  };

  return (
    <Page crumbs={[{ label: "Reports" }]} width="wide">
      <PageHeader
        title="Reports"
        lead="Each report answers one question for one audience, shows what changed since last period, and becomes a locked record once sent."
        actions={
          <>
            <Link href="/reports/sent">
              <Button variant="secondary">
                <Archive size={14} /> Sent <span className="text-muted">{sentCount}</span>
              </Button>
            </Link>
            <Link href="/reports/schedules">
              <Button variant="secondary">
                <CalendarClock size={14} /> My schedules {mySchedules ? <span className="text-muted">{mySchedules}</span> : null}
              </Button>
            </Link>
            {rep.can("configure") && (
              <Link href="/settings/reports">
                <Button variant="ghost">
                  <Settings2 size={14} /> Report settings
                </Button>
              </Link>
            )}
          </>
        }
      />

      <div className="relative max-w-md">
        <Search size={15} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-faint" />
        <Input aria-label="Search reports" placeholder="Search reports, questions or audiences" value={q} onChange={(e) => setQ(e.target.value)} className="w-full pl-8" />
      </div>

      {!q && recent.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="flex items-center gap-1.5 text-[13px] font-semibold text-muted">
            <Clock size={14} /> Recently opened
          </h2>
          <div className="flex flex-wrap gap-2">
            {recent.map((r) => {
              const t = live.find((x) => x.id === r.templateId)!;
              return (
                <Link key={`${r.templateId}-${r.scope.id}`} href={viewHref(r.templateId, r.scope)} className="press inline-flex items-center gap-2 rounded-md border border-line px-3 py-1.5 text-[13px] hover:bg-hover">
                  <span className="font-medium">{t.name}</span>
                  <span className="text-muted">{scopeLabel(state, r.scope)}</span>
                  <span className="text-xs text-faint">{relative(r.at)}</span>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {favs.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="flex items-center gap-1.5 text-[15px] font-semibold">
            <Star size={15} className="text-tone-yellow" fill="currentColor" /> Favourites
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{favs.map(card)}</div>
        </section>
      )}

      {q ? (
        results.length ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{results.map(card)}</div>
        ) : (
          <EmptyState icon={<Search size={22} />} title={`No report matches “${q}”`} body="Try a question like “on track” or an audience like “client”." />
        )
      ) : (
        GROUPS.map((g) => {
          const ts = live.filter((t) => t.audiences[0] === g.a);
          return (
            <section key={g.a} className="flex flex-col gap-3">
              <div>
                <h2 className="text-[15px] font-semibold">{g.title}</h2>
                <p className="text-[13px] text-muted">{g.lead}</p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {ts.map(card)}
                {g.a === "Team" && (
                  <Link href="/tasks" className="press flex flex-col gap-2.5 rounded-lg border border-line p-4 hover:bg-hover">
                    <span className="flex items-center gap-1.5 font-semibold">
                      <ListChecks size={15} /> My work
                    </span>
                    <p className="text-[13px] text-muted">Your own items, tasks and approvals. A live view, not a report: it&apos;s never sent.</p>
                    <span className="mt-auto inline-flex items-center gap-0.5 text-[13px] text-muted">
                      Open my work <ChevronRight size={14} />
                    </span>
                  </Link>
                )}
              </div>
            </section>
          );
        })
      )}
    </Page>
  );
}
