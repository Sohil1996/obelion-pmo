"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { BarChart3, Blocks, Building, Copy, FolderKanban, Lock, Palette, Pencil, Plus, RotateCcw, Trash2, Upload, Workflow, Zap } from "lucide-react";
import { Page } from "@/components/shell";
import { Button, ConfirmButton, EmptyState, Field, Input, PageHeader, SectionTitle, Select, Switch, Tabs, Tag, cx } from "@/components/ui";
import { useStore } from "@/lib/store";
import { useReporting } from "@/lib/use-reporting";
import type { Audience, DataCategory, Portfolio, ReportAction, ReportTemplate, Thresholds } from "@/lib/report-types";
import { AUDIENCES, CATEGORY_LABEL, DATA_CATEGORIES, REPORT_ACTIONS } from "@/lib/report-types";
import { canSeePortfolio, portfolioProjects } from "@/lib/reporting";
import { SEVERITIES, type SystemRole } from "@/lib/types";
import { PortfolioEditor, blankPortfolio } from "@/components/reports/portfolio-editor";
import { TemplateEditor, adjustTemplate, duplicateTemplate, newTemplate } from "@/components/reports/template-editor";
import { ScheduleRow } from "@/components/reports/schedule-row";
import { AudienceTag } from "@/components/reports/common";
import { formatDate } from "@/lib/dates";

const SECTIONS = ["portfolios", "templates", "definitions", "audiences", "schedules", "branding", "permissions"] as const;
type Sec = (typeof SECTIONS)[number];
const SEC_LABEL: Record<Sec, string> = { portfolios: "Portfolios", templates: "Templates", definitions: "Definitions", audiences: "Audiences", schedules: "Schedules", branding: "Branding & PDF", permissions: "Permissions" };

export default function ReportSettingsPage() {
  return (
    <Suspense fallback={null}>
      <ReportSettings />
    </Suspense>
  );
}

function ReportSettings() {
  const sp = useSearchParams();
  const router = useRouter();
  const { state } = useStore();
  const rep = useReporting();
  const admin = rep.can("configure");
  const ownsEditable = state.portfolios.some((p) => p.ownerId === state.currentUserId && p.allowOwnerEdit);
  const allowed: Sec[] = admin ? [...SECTIONS] : ownsEditable ? ["portfolios"] : [];
  const raw = sp.get("section") as Sec | null;
  const sec: Sec = raw && allowed.includes(raw) ? raw : allowed[0] ?? "portfolios";
  return (
    <Page crumbs={[{ label: "Settings", href: "/settings" }, { label: "Reports" }]}>
      <PageHeader title="Settings" lead="Workspace, integrations, automations and how the app looks. Your own details are on your Profile." />
      <Tabs
        label="Settings sections"
        value="reports"
        onChange={(t) => router.push(t === "reports" ? "/settings/reports" : t === "workspace" ? "/settings" : `/settings?tab=${t}`)}
        tabs={[
          { id: "workspace", label: "Workspace", icon: <Building size={15} /> },
          { id: "integrations", label: "Integrations", icon: <Blocks size={15} /> },
          { id: "automations", label: "Automations", icon: <Zap size={15} /> },
          { id: "lifecycle", label: "Lifecycle", icon: <Workflow size={15} /> },
          { id: "reports", label: "Reports", icon: <BarChart3 size={15} /> },
          { id: "appearance", label: "Appearance", icon: <Palette size={15} /> },
        ]}
        className="-mb-3"
      />
      {!allowed.length ? (
        <EmptyState icon={<Lock size={22} />} title="Only admins can change report settings" body="Ask a workspace owner or admin. You can still run, export and subscribe to reports." action={<Link href="/reports"><Button variant="secondary">Go to reports</Button></Link>} />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[180px_minmax(0,1fr)]">
          <nav aria-label="Report settings" className="no-scrollbar flex gap-1 overflow-x-auto lg:flex-col">
            {allowed.map((s) => (
              <Link key={s} href={`/settings/reports?section=${s}`} scroll={false} aria-current={s === sec ? "page" : undefined} className={cx("shrink-0 rounded-md px-2.5 py-1.5 text-sm", s === sec ? "bg-active font-medium" : "text-muted hover:bg-hover hover:text-text")}>
                {SEC_LABEL[s]}
              </Link>
            ))}
          </nav>
          <div key={sec} className="anim-enter min-w-0">
            {sec === "portfolios" && <Portfolios admin={admin} />}
            {sec === "templates" && <Templates />}
            {sec === "definitions" && <Definitions />}
            {sec === "audiences" && <Audiences />}
            {sec === "schedules" && <AllSchedules />}
            {sec === "branding" && <Branding />}
            {sec === "permissions" && <Permissions />}
          </div>
        </div>
      )}
    </Page>
  );
}

/* ── Portfolios ── */

function Portfolios({ admin }: { admin: boolean }) {
  const { state } = useStore();
  const rep = useReporting();
  const [edit, setEdit] = useState<(Omit<Portfolio, "id" | "createdAt"> & { id?: string }) | null>(null);
  const list = state.portfolios.filter((p) => (admin ? true : p.ownerId === state.currentUserId && p.allowOwnerEdit));
  const vis = { everyone: "Everyone", owner: "Owner and admins", people: "Chosen people" };
  return (
    <section className="flex flex-col gap-4">
      <SectionTitle hint="Groups of projects that reports run on" right={admin && <Button size="sm" variant="primary" onClick={() => setEdit(blankPortfolio(state.currentUserId))}><Plus size={13} /> New portfolio</Button>}>
        Portfolios
      </SectionTitle>
      <ul className="flex flex-col gap-2">
        {list.map((p) => {
          const n = portfolioProjects(p, state.projects);
          return (
            <li key={p.id} className="flex flex-wrap items-start gap-3 rounded-lg border border-line px-4 py-3">
              <FolderKanban size={17} className="mt-0.5 text-faint" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-medium">{p.name}</span>
                  <Tag>{p.kind === "all" ? "Default" : p.kind === "rules" ? "Rules" : "Manual"}</Tag>
                  {Object.keys(p.overrides).length > 0 && <Tag tone="blue">Own thresholds</Tag>}
                  {!canSeePortfolio(p, state.currentUserId, rep.role) && <Tag tone="orange">Hidden from you</Tag>}
                </div>
                <p className="mt-0.5 text-[13px] text-muted">
                  {n.length} project{n.length === 1 ? "" : "s"} · owner {state.users.find((u) => u.id === p.ownerId)?.name} · {vis[p.visibility]}
                  {p.allowOwnerEdit && p.kind !== "all" ? " · owner can edit" : ""}
                </p>
                {p.kind === "rules" && (
                  <p className="mt-0.5 text-xs text-faint">
                    {p.conditions.map((c) => `${c.field} ${c.op} ${c.field === "client" ? state.clients.find((x) => x.id === c.value)?.name : c.field === "lead" ? state.users.find((u) => u.id === c.value)?.name : c.value}`).join(p.match === "all" ? " and " : " or ")}
                  </p>
                )}
              </div>
              <Button size="sm" variant="ghost" onClick={() => setEdit(p)}>
                <Pencil size={13} /> Edit
              </Button>
            </li>
          );
        })}
      </ul>
      {edit && <PortfolioEditor initial={edit} ownerOnly={!admin} onClose={() => setEdit(null)} />}
    </section>
  );
}

/* ── Templates ── */

function Templates() {
  const { state, actions } = useStore();
  const rep = useReporting();
  const [edit, setEdit] = useState<ReportTemplate | null>(null);
  const tenant = state.reportTemplates;
  return (
    <section className="flex flex-col gap-5">
      <SectionTitle hint="Adjust the platform's reports or build your own" right={<Button size="sm" variant="primary" onClick={() => setEdit(newTemplate())}><Plus size={13} /> New template</Button>}>
        Templates
      </SectionTitle>
      <div className="flex flex-col gap-2">
        <h3 className="text-[13px] font-semibold text-muted">From the platform</h3>
        <ul className="divide-y divide-line rounded-lg border border-line">
          {rep.systemTemplates.map((t) => {
            const adj = tenant.find((x) => x.replaces === t.id);
            const locked = !rep.included.has(t.id);
            return (
              <li key={t.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-medium">{t.name}</span>
                    {t.audiences.map((a) => <AudienceTag key={a} a={a} />)}
                    {adj && <Tag tone="blue">{adj.status === "published" ? "Adjusted for this workspace" : "Adjustment in draft"}</Tag>}
                    {locked && <Tag><Lock size={11} /> Not in {rep.planName}</Tag>}
                  </div>
                  <p className="text-[13px] text-muted">{t.question}</p>
                </div>
                {!locked && (
                  <div className="flex gap-1">
                    <Button size="sm" variant="ghost" onClick={() => setEdit(adj ?? adjustTemplate(t))}>
                      <Pencil size={13} /> {adj ? "Edit adjustments" : "Adjust"}
                    </Button>
                    {adj && (
                      <ConfirmButton size="sm" variant="ghost" title="Go back to the platform's version?" body="Your shown, hidden and reordered sections are removed. Sent reports don't change." confirm="Reset" onConfirm={() => actions.deleteTemplate(adj.id)}>
                        <RotateCcw size={13} /> Reset
                      </ConfirmButton>
                    )}
                    <Button size="sm" variant="ghost" onClick={() => setEdit(duplicateTemplate(t))}>
                      <Copy size={13} /> Duplicate
                    </Button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
      <div className="flex flex-col gap-2">
        <h3 className="text-[13px] font-semibold text-muted">This workspace&apos;s own</h3>
        {tenant.filter((t) => !t.replaces).length ? (
          <ul className="divide-y divide-line rounded-lg border border-line">
            {tenant.filter((t) => !t.replaces).map((t) => (
              <li key={t.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-medium">{t.name}</span>
                    {t.audiences.map((a) => <AudienceTag key={a} a={a} />)}
                    <Tag tone={t.status === "published" ? "green" : "gray"}>{t.status === "published" ? "Published" : "Draft"}</Tag>
                  </div>
                  <p className="text-[13px] text-muted">
                    {t.sections.filter((s) => s.visible).length} sections · updated {formatDate(t.updatedAt)}
                    {t.basedOn ? ` · based on ${rep.systemTemplates.find((x) => x.id === t.basedOn)?.name}` : ""}
                  </p>
                </div>
                <div className="flex gap-1">
                  <Button size="sm" variant="ghost" onClick={() => setEdit(t)}>
                    <Pencil size={13} /> Edit
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setEdit(duplicateTemplate(t))} aria-label={`Duplicate ${t.name}`}>
                    <Copy size={13} />
                  </Button>
                  <ConfirmButton size="sm" variant="ghost" danger title={`Delete ${t.name}?`} body="Schedules that use it stop. Sent reports stay in the archive." confirm="Delete template" onConfirm={() => actions.deleteTemplate(t.id)} aria-label={`Delete ${t.name}`}>
                    <Trash2 size={13} />
                  </ConfirmButton>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="No templates of your own yet" body="Duplicate a platform report or start from the widget library." />
        )}
      </div>
      {edit && <TemplateEditor initial={edit} onClose={() => setEdit(null)} />}
    </section>
  );
}

/* ── Definitions ── */

const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const ZONES = ["Asia/Riyadh", "Asia/Dubai", "Africa/Cairo", "Europe/London", "UTC"];
function Definitions() {
  const { state, actions } = useStore();
  const rep = useReporting();
  const sys = rep.systemThresholds;
  const [t, setT] = useState<Partial<Thresholds>>(state.reportSettings.thresholds);
  const eff = { ...sys, ...t };
  const num = (k: keyof Thresholds, v: string) => {
    const o = { ...t } as Record<string, unknown>;
    if (v === "" || Number(v) === sys[k]) delete o[k];
    else o[k] = Math.max(0, Number(v));
    setT(o as Partial<Thresholds>);
  };
  const val = <K extends keyof Thresholds>(k: K, v: Thresholds[K]) => {
    const o = { ...t } as Record<string, unknown>;
    if (JSON.stringify(v) === JSON.stringify(sys[k])) delete o[k];
    else o[k] = v;
    setT(o as Partial<Thresholds>);
  };
  const dirty = JSON.stringify(t) !== JSON.stringify(state.reportSettings.thresholds);
  const row = (k: keyof Thresholds, label: string, hint: string, unit: string) => (
    <div className="flex flex-wrap items-center gap-3 py-2.5">
      <div className="min-w-[220px] flex-1">
        <div className="text-sm">{label}</div>
        <div className="text-[13px] text-muted">{hint}</div>
      </div>
      <Input type="number" min={0} aria-label={label} value={eff[k] as number} onChange={(e) => num(k, e.target.value)} className="w-20" />
      <span className="w-28 text-[13px] text-muted">{unit}</span>
      {k in t ? <Tag tone="blue">Changed</Tag> : <span className="w-[70px] text-xs text-faint">Platform</span>}
    </div>
  );
  return (
    <section className="flex flex-col gap-4">
      <SectionTitle hint="How green, amber and red are decided" right={<div className="flex gap-2"><Button size="sm" variant="ghost" disabled={!Object.keys(t).length} onClick={() => setT({})}><RotateCcw size={13} /> Platform defaults</Button><Button size="sm" variant="primary" disabled={!dirty} onClick={() => actions.updateReportSettings({ thresholds: t }, "Definitions saved")}>Save</Button></div>}>
        Definitions
      </SectionTitle>
      <div className="rounded-lg bg-callout px-4 py-3 text-[13px] leading-relaxed">
        <b>Red</b> when a milestone or release is more than {eff.redLateDays} working days late, a high risk is open, or a gate was sent back in the last 7 days. <b>Amber</b> when anything is late or work is blocked more than {eff.blockedDays} working days. Otherwise <b>green</b>.
      </div>
      <div className="divide-y divide-line">
        {row("redLateDays", "Late enough to be red", "Milestones and releases", "working days late")}
        {row("blockedDays", "Blocked too long", "Items blocked longer than this are exceptions", "working days")}
        {row("gateWaitDays", "Gate waiting too long", "Approval requested and not decided", "working days")}
        {row("kpiTolerance", "KPI below target", "Shortfall against target before it's an exception", "% of target")}
        {row("highRiskScore", "High risk score", "Severity × probability, out of 20", "or more")}
        <div className="flex flex-wrap items-center gap-3 py-2.5">
          <div className="min-w-[220px] flex-1">
            <div className="text-sm">High risk severities</div>
            <div className="text-[13px] text-muted">Always counted as high, whatever the score</div>
          </div>
          <div className="flex gap-1.5">
            {SEVERITIES.map((s) => {
              const on = eff.highRiskSeverities.includes(s);
              return (
                <button key={s} type="button" aria-pressed={on} onClick={() => val("highRiskSeverities", on ? eff.highRiskSeverities.filter((x) => x !== s) : [...eff.highRiskSeverities, s])} className={cx("h-7 rounded-full border px-2.5 text-[13px]", on ? "border-text bg-text text-bg" : "border-line text-muted hover:bg-hover")}>
                  {s}
                </button>
              );
            })}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3 py-2.5">
          <div className="min-w-[220px] flex-1">
            <div className="text-sm">Reporting week</div>
            <div className="text-[13px] text-muted">Weekly reports cover this week; scheduled ones go out at this time</div>
          </div>
          <Select aria-label="Week starts" value={eff.periodStart} onChange={(e) => val("periodStart", e.target.value as Thresholds["periodStart"])} className="w-32">
            <option value="Monday">Mon – Sun</option>
            <option value="Sunday">Sun – Sat</option>
          </Select>
          <Select aria-label="Send day" value={eff.sendDay} onChange={(e) => val("sendDay", e.target.value)} className="w-32">
            {WEEKDAYS.map((d) => <option key={d}>{d}</option>)}
          </Select>
          <Input type="time" aria-label="Send time" value={eff.sendTime} onChange={(e) => val("sendTime", e.target.value)} className="w-28" />
          <Select aria-label="Time zone" value={eff.timezone} onChange={(e) => val("timezone", e.target.value)} className="w-36">
            {ZONES.map((z) => <option key={z}>{z}</option>)}
          </Select>
        </div>
      </div>
      <label className="flex items-center justify-between gap-3 rounded-lg border border-line px-4 py-3 text-sm">
        <span>
          Portfolios can override these
          <span className="block text-[13px] text-muted">Each portfolio can set its own thresholds. Overrides: {state.portfolios.filter((p) => Object.keys(p.overrides).length).map((p) => p.name).join(", ") || "none"}</span>
        </span>
        <Switch label="Allow portfolio overrides" checked={state.reportSettings.allowPortfolioOverrides} onChange={(v) => actions.updateReportSettings({ allowPortfolioOverrides: v }, v ? "Portfolio overrides on" : "Portfolio overrides off")} />
      </label>
      <div className="flex flex-col gap-2 rounded-lg border border-line px-4 py-3">
        <span className="text-sm font-medium">Threshold alerts</span>
        <label className="flex items-center justify-between gap-3 text-sm">
          A project turns red
          <Switch label="Red project alerts" checked={state.reportSettings.alerts.projectRed} onChange={(v) => actions.updateReportSettings({ alerts: { ...state.reportSettings.alerts, projectRed: v } }, "Alerts saved")} />
        </label>
        <label className="flex items-center justify-between gap-3 text-sm">
          A gate waits too long
          <Switch label="Gate waiting alerts" checked={state.reportSettings.alerts.gateWaiting} onChange={(v) => actions.updateReportSettings({ alerts: { ...state.reportSettings.alerts, gateWaiting: v } }, "Alerts saved")} />
        </label>
        <p className="text-xs text-muted">People can turn these off for themselves in My schedules.</p>
      </div>
      <p className="text-xs text-muted">Changes apply to the next reports. Sent reports keep the definitions they were sent with.</p>
    </section>
  );
}

/* ── Audiences ── */

const LOCKED_CLIENT: DataCategory[] = ["risks", "people", "teamDetail"];
function Audiences() {
  const { state, actions } = useStore();
  const h = state.reportSettings.hidden;
  const toggle = (a: Audience, c: DataCategory) => {
    const cur = h[a] ?? [];
    const next = { ...h, [a]: cur.includes(c) ? cur.filter((x) => x !== c) : [...cur, c] };
    actions.updateReportSettings({ hidden: next }, `${a} can ${cur.includes(c) ? "now" : "no longer"} see ${CATEGORY_LABEL[c].label.toLowerCase()}`);
  };
  return (
    <section className="flex flex-col gap-4">
      <SectionTitle hint="What each audience can see, in the view, the PDF, Excel and links">Audiences</SectionTitle>
      <div className="overflow-x-auto rounded-lg border border-line">
        <table className="w-full min-w-[560px] text-[13px]">
          <thead>
            <tr className="border-b border-line text-left text-xs text-muted">
              <th className="px-3 py-2 font-normal">Data</th>
              {AUDIENCES.map((a) => (
                <th key={a} className="px-3 py-2 text-center font-normal">
                  <AudienceTag a={a} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {DATA_CATEGORIES.map((c) => (
              <tr key={c} className="border-b border-line last:border-0">
                <td className="px-3 py-2">
                  {CATEGORY_LABEL[c].label}
                  <span className="block text-xs text-muted">{CATEGORY_LABEL[c].hint}</span>
                </td>
                {AUDIENCES.map((a) => {
                  const locked = a === "Client" && LOCKED_CLIENT.includes(c);
                  const visible = !(h[a] ?? []).includes(c);
                  return (
                    <td key={a} className="px-3 py-2 text-center">
                      <input type="checkbox" aria-label={`${a} sees ${CATEGORY_LABEL[c].label}`} checked={visible && !locked} disabled={locked} onChange={() => toggle(a, c)} title={locked ? "Clients never see internal risks, people or team detail" : undefined} />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted">Sections that only show hidden data are left out for that audience. Client reports never link to internal items.</p>
    </section>
  );
}

/* ── Schedules ── */

function AllSchedules() {
  const { state } = useStore();
  const list = [...state.reportSchedules].sort((a, b) => Number(a.personal) - Number(b.personal));
  return (
    <section className="flex flex-col gap-4">
      <SectionTitle hint={`${list.length} in this workspace`}>Schedules</SectionTitle>
      {list.length ? <ul className="divide-y divide-line rounded-lg border border-line">{list.map((s) => <ScheduleRow key={s.id} s={s} showOwner />)}</ul> : <EmptyState title="No schedules" />}
      <p className="text-xs text-muted">Schedules run at their time zone. If a run fails, it retries once and the owner is notified.</p>
    </section>
  );
}

/* ── Branding ── */

function Branding() {
  const { state, actions } = useStore();
  const b = state.reportSettings.branding;
  const set = (p: Partial<typeof b>, label = "Branding saved") => actions.updateReportSettings({ branding: { ...b, ...p } }, label);
  const [title, setTitle] = useState(b.coverTitle);
  const onLogo = (f: File | undefined) => {
    if (!f) return;
    if (f.size > 300_000) return actions.updateReportSettings({}, "Logo must be under 300 KB");
    const r = new FileReader();
    r.onload = () => set({ logo: String(r.result) }, "Logo saved");
    r.readAsDataURL(f);
  };
  return (
    <section className="flex flex-col gap-5">
      <SectionTitle hint="How exported and emailed reports look">Branding &amp; PDF</SectionTitle>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_260px]">
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-3">
            {b.logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={b.logo} alt="Report logo" className="h-10 w-auto rounded border border-line" />
            ) : (
              <span className="flex size-10 items-center justify-center rounded font-bold text-white" style={{ background: b.color }}>
                O
              </span>
            )}
            <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-line px-3 text-[13px] hover:bg-hover">
              <Upload size={13} /> Upload logo
              <input type="file" accept="image/png,image/jpeg,image/svg+xml" className="sr-only" onChange={(e) => onLogo(e.target.files?.[0])} />
            </label>
            {b.logo && (
              <Button size="sm" variant="ghost" onClick={() => set({ logo: null }, "Logo removed")}>
                Remove
              </Button>
            )}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Accent colour">
              {(id) => (
                <div className="flex items-center gap-2">
                  <input id={id} type="color" value={b.color} onChange={(e) => set({ color: e.target.value })} className="h-8 w-12 cursor-pointer rounded border border-line" />
                  <span className="font-mono text-[13px] text-muted">{b.color}</span>
                </div>
              )}
            </Field>
            <Field label="Language" hint="Arabic reports read right to left.">
              {(id) => (
                <Select id={id} value={b.language} onChange={(e) => set({ language: e.target.value as "en" | "ar" }, "Report language saved")}>
                  <option value="en">English</option>
                  <option value="ar">العربية (Arabic)</option>
                </Select>
              )}
            </Field>
            <Field label="Page size">
              {(id) => (
                <Select id={id} value={b.pageSize} onChange={(e) => set({ pageSize: e.target.value as "A4" | "Letter" })}>
                  <option>A4</option>
                  <option>Letter</option>
                </Select>
              )}
            </Field>
            <Field label="Orientation">
              {(id) => (
                <Select id={id} value={b.orientation} onChange={(e) => set({ orientation: e.target.value as "landscape" | "portrait" })}>
                  <option value="landscape">Landscape</option>
                  <option value="portrait">Portrait</option>
                </Select>
              )}
            </Field>
          </div>
          <label className="flex items-center justify-between gap-3 rounded-lg border border-line px-4 py-3 text-sm">
            <span>
              Cover page
              <span className="block text-[13px] text-muted">Logo, title, scope and period on the first PDF page</span>
            </span>
            <Switch label="Cover page" checked={b.cover} onChange={(v) => set({ cover: v })} />
          </label>
          {b.cover && (
            <div className="flex items-end gap-2">
              <Field label="Cover label">{(id) => <Input id={id} value={title} onChange={(e) => setTitle(e.target.value)} className="w-64" />}</Field>
              <Button disabled={title === b.coverTitle || !title.trim()} onClick={() => set({ coverTitle: title.trim() })}>
                Save
              </Button>
            </div>
          )}
        </div>
        <div aria-label="PDF preview" className={cx("mx-auto flex flex-col rounded-md border border-line bg-white p-3 text-[9px] text-neutral-800 shadow-sm", b.orientation === "landscape" ? "aspect-[297/210] w-[260px]" : "aspect-[210/297] w-[180px]")} dir={b.language === "ar" ? "rtl" : "ltr"}>
          <div className="flex items-center gap-1.5 border-b-2 pb-1" style={{ borderColor: b.color }}>
            {b.logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={b.logo} alt="" className="h-3 w-auto" />
            ) : (
              <span className="size-3 rounded-sm" style={{ background: b.color }} />
            )}
            <span className="font-semibold">{b.language === "ar" ? "استثناءات المحفظة" : "Portfolio Exceptions"}</span>
          </div>
          <div className="mt-1.5 grid grid-cols-4 gap-1">
            {[0, 1, 2, 3].map((i) => <div key={i} className="h-4 rounded-sm bg-neutral-100" />)}
          </div>
          <div className="mt-1.5 flex-1 space-y-1">
            {[0, 1, 2, 3, 4].map((i) => <div key={i} className="h-1.5 rounded-sm bg-neutral-100" />)}
          </div>
          <div className="text-[7px] text-neutral-400">{b.pageSize} · {b.orientation}</div>
        </div>
      </div>
    </section>
  );
}

/* ── Permissions ── */

const ROLES: SystemRole[] = ["Owner", "Admin", "Account manager", "Project manager", "Member"];
const ACTION_LABEL: Record<ReportAction, { label: string; hint: string }> = {
  run: { label: "Run", hint: "Open reports in the app" },
  export: { label: "Export", hint: "PDF and Excel" },
  send: { label: "Send", hint: "Send now and correct sent reports" },
  schedule: { label: "Schedule", hint: "Send to others on a schedule" },
  configure: { label: "Configure", hint: "These settings" },
};
function Permissions() {
  const { state, actions } = useStore();
  const p = state.reportSettings.permissions;
  const toggle = (a: ReportAction, r: SystemRole) => {
    const on = p[a].includes(r);
    actions.updateReportSettings({ permissions: { ...p, [a]: on ? p[a].filter((x) => x !== r) : [...p[a], r] } }, `${r}: ${ACTION_LABEL[a].label.toLowerCase()} ${on ? "off" : "on"}`);
  };
  return (
    <section className="flex flex-col gap-4">
      <SectionTitle hint="What each role can do with reports">Permissions</SectionTitle>
      <div className="overflow-x-auto rounded-lg border border-line">
        <table className="w-full min-w-[600px] text-[13px]">
          <thead>
            <tr className="border-b border-line text-left text-xs text-muted">
              <th className="px-3 py-2 font-normal">Role</th>
              {REPORT_ACTIONS.map((a) => (
                <th key={a} className="px-3 py-2 text-center font-normal">
                  {ACTION_LABEL[a].label}
                  <span className="block text-[11px] text-faint">{ACTION_LABEL[a].hint}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ROLES.map((r) => (
              <tr key={r} className="border-b border-line last:border-0">
                <td className="px-3 py-2 font-medium">{r}</td>
                {REPORT_ACTIONS.map((a) => (
                  <td key={a} className="px-3 py-2 text-center">
                    <input type="checkbox" aria-label={`${r} can ${a}`} checked={r === "Owner" || p[a].includes(r)} disabled={r === "Owner"} onChange={() => toggle(a, r)} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted">Owners can always do everything. Anyone who can run reports can subscribe themselves.</p>
    </section>
  );
}
