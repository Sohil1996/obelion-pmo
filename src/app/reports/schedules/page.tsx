"use client";

import Link from "next/link";
import { useMemo } from "react";
import { BellRing, CalendarClock, Mail } from "lucide-react";
import { Page } from "@/components/shell";
import { EmptyState, PageHeader, SectionTitle, Switch } from "@/components/ui";
import { useStore } from "@/lib/store";
import { useReporting } from "@/lib/use-reporting";
import { alertsOf } from "@/lib/reporting";
import { ScheduleRow } from "@/components/reports/schedule-row";

export default function MySchedules() {
  const { state, actions } = useStore();
  const rep = useReporting();
  const me = state.currentUserId;
  const mine = state.reportSchedules.filter((s) => s.ownerId === me && !s.personal);
  const subs = state.reportSchedules.filter((s) => s.ownerId === me && s.personal);
  const alerts = useMemo(() => alertsOf(rep.ctx(), { projectRed: state.reportSettings.alerts.projectRed && rep.prefs.alerts.projectRed, gateWaiting: state.reportSettings.alerts.gateWaiting && rep.prefs.alerts.gateWaiting }), [rep, state.reportSettings.alerts]);
  return (
    <Page crumbs={[{ label: "Reports", href: "/reports" }, { label: "My schedules" }]}>
      <PageHeader title="My schedules" lead="Reports you send on a schedule, reports you subscribe to, and the alerts you get when something crosses a threshold." />

      <section className="flex flex-col gap-3">
        <SectionTitle hint="Sent to others on a schedule">Schedules</SectionTitle>
        {mine.length ? (
          <ul className="divide-y divide-line rounded-lg border border-line">{mine.map((s) => <ScheduleRow key={s.id} s={s} />)}</ul>
        ) : (
          <EmptyState icon={<CalendarClock size={22} />} title="No schedules" body={rep.can("schedule") ? "Open a report and choose Schedule." : "Your role can't schedule reports. You can still subscribe yourself."} />
        )}
      </section>

      <section className="flex flex-col gap-3">
        <SectionTitle hint="Sent only to you">Subscriptions</SectionTitle>
        {subs.length ? (
          <ul className="divide-y divide-line rounded-lg border border-line">{subs.map((s) => <ScheduleRow key={s.id} s={s} />)}</ul>
        ) : (
          <EmptyState icon={<Mail size={22} />} title="No subscriptions" body="Open any report and choose Subscribe to get it by email." />
        )}
      </section>

      <section className="flex flex-col gap-3">
        <SectionTitle hint="In the notifications bell">Alerts</SectionTitle>
        <div className="flex flex-col gap-2 rounded-lg border border-line p-4">
          <label className="flex items-center justify-between gap-3 text-sm">
            <span>
              A project turns red
              <span className="block text-[13px] text-muted">Compared with the last weekly snapshot</span>
            </span>
            <Switch label="Alert when a project turns red" checked={rep.prefs.alerts.projectRed} disabled={!state.reportSettings.alerts.projectRed} onChange={(v) => actions.setAlertPrefs({ ...rep.prefs.alerts, projectRed: v })} />
          </label>
          <label className="flex items-center justify-between gap-3 text-sm">
            <span>
              A gate waits too long
              <span className="block text-[13px] text-muted">More than {rep.thresholdsFor().gateWaitDays} working days</span>
            </span>
            <Switch label="Alert when a gate waits too long" checked={rep.prefs.alerts.gateWaiting} disabled={!state.reportSettings.alerts.gateWaiting} onChange={(v) => actions.setAlertPrefs({ ...rep.prefs.alerts, gateWaiting: v })} />
          </label>
          {(!state.reportSettings.alerts.projectRed || !state.reportSettings.alerts.gateWaiting) && <p className="text-xs text-muted">Some alerts are switched off for the workspace by an admin.</p>}
        </div>
        {alerts.length > 0 && (
          <ul className="divide-y divide-line rounded-lg border border-line text-[13px]">
            {alerts.map((a) => (
              <li key={a.key} className="flex items-center gap-2 px-4 py-2.5">
                <BellRing size={14} className={a.kind === "projectRed" ? "text-tone-red" : "text-tone-orange"} />
                <Link href={a.href} className="flex-1 hover:underline">
                  {a.text}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </Page>
  );
}
