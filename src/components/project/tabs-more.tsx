"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Avatar, Button, EmptyState, Field, InlineSelect, Input, Modal, Progress, SectionTitle, Select, StatusTag, Tag } from "../ui";
import { ReleaseCard } from "./release-card";
import { useStore } from "@/lib/store";
import { formatDate, relative, todayISO } from "@/lib/dates";
import { byId, fmtKpi, kpiGapLabel, kpiOnTarget, kpiProgress, milestoneState, selfApprovalRoles } from "@/lib/selectors";
import { GATE_APPROVER, GATE_ROLES, PHASES, RAID_TYPES, type Environment, type GateRole, type Kpi, type Project, type RaidEntry } from "@/lib/types";

/* ── Milestones ─────────────────────────────────── */

export function MilestonesTab({ project }: { project: Project }) {
  const { state, actions } = useStore();
  const today = todayISO();
  const list = state.milestones.filter((m) => m.projectId === project.id).sort((a, b) => a.date.localeCompare(b.date));
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(today);

  return (
    <div className="flex flex-col gap-5">
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!title.trim()) return;
          actions.addMilestone({ projectId: project.id, title: title.trim(), date });
          setTitle("");
        }}
      >
        <Field label="New milestone">{(id) => <Input id={id} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Q1 2027 · Governance" className="w-72" />}</Field>
        <Field label="Date">{(id) => <Input id={id} type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-44" />}</Field>
        <Button type="submit" variant="primary" disabled={!title.trim()}>
          <Plus size={14} /> Add
        </Button>
      </form>
      {list.length === 0 ? (
        <EmptyState title="No milestones yet" body="Milestones appear on the cross-project roadmap." />
      ) : (
        <ul className="border-t border-line">
          {list.map((m) => {
            const st = milestoneState(m, today);
            return (
              <li key={m.id} className="flex flex-wrap items-center gap-3 border-b border-line py-3">
                <input
                  type="checkbox"
                  className="size-4 cursor-pointer accent-[var(--accent)]"
                  checked={m.done}
                  aria-label={`Mark ${m.title} done`}
                  onChange={() => actions.updateMilestone(m.id, { done: !m.done })}
                />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium">{m.title}</div>
                  <div className="text-[13px] text-muted">
                    {formatDate(m.date)} · {relative(m.date, today)}
                  </div>
                </div>
                <StatusTag status={st} />
                <Button variant="ghost" size="sm" aria-label={`Delete ${m.title}`} onClick={() => actions.deleteMilestone(m.id)}>
                  <Trash2 size={14} />
                </Button>
              </li>
            );
          })}
        </ul>
      )}
      <p className="text-[13px] text-muted">A milestone past its date shows as Missed until you tick it done.</p>
    </div>
  );
}

/* ── Releases ───────────────────────────────────── */

export function ReleasesTab({ project }: { project: Project }) {
  const { state, actions } = useStore();
  const list = state.releases.filter((r) => r.projectId === project.id).sort((a, b) => a.targetDate.localeCompare(b.targetDate));
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ version: "", name: "", targetDate: todayISO() });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-3 rounded-md bg-callout px-4 py-3 text-[13px] text-muted">
        <span className="flex-1">
          One lifecycle for items, releases and gates: {PHASES.join(" → ")}. Each step is approved by the role shown in People.
        </span>
        <Button variant="primary" onClick={() => setOpen(true)}>
          <Plus size={14} /> New release
        </Button>
      </div>
      {list.length === 0 && <EmptyState title="No releases" body="Create the first release to start tracking gates." />}
      {list.map((r) => (
        <section key={r.id} className="rounded-lg border border-line p-5">
          <ReleaseCard release={r} />
        </section>
      ))}
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="New release"
        footer={
          <>
            <Button onClick={() => setOpen(false)}>Cancel</Button>
            <Button
              variant="primary"
              disabled={!f.version.trim()}
              onClick={() => {
                actions.addRelease({ projectId: project.id, version: f.version.trim().replace(/^v/i, ""), name: f.name.trim() || "Untitled", targetDate: f.targetDate });
                setOpen(false);
                setF({ version: "", name: "", targetDate: todayISO() });
              }}
            >
              Create release
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Version">{(id) => <Input id={id} autoFocus value={f.version} onChange={(e) => setF({ ...f, version: e.target.value })} placeholder="1.2.0" />}</Field>
          <Field label="Name">{(id) => <Input id={id} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Governance" />}</Field>
          <Field label="Target date">{(id) => <Input id={id} type="date" value={f.targetDate} onChange={(e) => setF({ ...f, targetDate: e.target.value })} />}</Field>
        </div>
      </Modal>
    </div>
  );
}

/* ── RAID ───────────────────────────────────────── */

export function RaidTab({ project }: { project: Project }) {
  const { state, actions } = useStore();
  const list = state.raid.filter((r) => r.projectId === project.id);
  const [open, setOpen] = useState(false);
  const blank = (): Omit<RaidEntry, "id" | "status"> => ({ projectId: project.id, type: "Risk", title: "", severity: "Medium", ownerId: state.currentUserId });
  const [f, setF] = useState(blank);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <p className="flex-1 text-[13px] text-muted">
          Risks, assumptions, issues and dependencies. {list.filter((r) => r.status === "Open").length} open.
        </p>
        <Button variant="primary" onClick={() => { setF(blank()); setOpen(true); }}>
          <Plus size={14} /> Log entry
        </Button>
      </div>
      {list.length === 0 ? (
        <EmptyState title="Nothing logged" body="Log risks and dependencies here so they show up in reviews and weekly updates." action={<Button onClick={() => { setF(blank()); setOpen(true); }}>Log the first one</Button>} />
      ) : (
        <div className="overflow-x-auto">
          <table className="data-table min-w-[680px]">
            <thead>
              <tr>
                <th scope="col" style={{ width: "12%" }}>Type</th>
                <th scope="col" style={{ width: "42%" }}>Title</th>
                <th scope="col" style={{ width: "12%" }}>Severity</th>
                <th scope="col" style={{ width: "20%" }}>Owner</th>
                <th scope="col" style={{ width: "14%" }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {list.map((r) => {
                const u = byId(state.users, r.ownerId);
                return (
                  <tr key={r.id}>
                    <td><StatusTag status={r.type} /></td>
                    <td className="font-medium">{r.title}</td>
                    <td><StatusTag status={r.severity} /></td>
                    <td>{u ? <span className="flex items-center gap-2"><Avatar name={u.name} tone={u.tone} size={20} />{u.name}</span> : "—"}</td>
                    <td>
                      <InlineSelect aria-label="Status" value={r.status} onChange={(e) => actions.updateRaid(r.id, { status: e.target.value as RaidEntry["status"] })}>
                        <option>Open</option>
                        <option>Closed</option>
                      </InlineSelect>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Log RAID entry"
        footer={
          <>
            <Button onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="primary" disabled={!f.title.trim()} onClick={() => { actions.addRaid({ ...f, title: f.title.trim() }); setOpen(false); }}>
              Log entry
            </Button>
          </>
        }
      >
        <Field label="Title">{(id) => <Input id={id} autoFocus value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />}</Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Type">{(id) => <Select id={id} value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as RaidEntry["type"] })}>{RAID_TYPES.map((t) => <option key={t}>{t}</option>)}</Select>}</Field>
          <Field label="Severity">{(id) => <Select id={id} value={f.severity} onChange={(e) => setF({ ...f, severity: e.target.value as RaidEntry["severity"] })}>{["Low", "Medium", "High"].map((t) => <option key={t}>{t}</option>)}</Select>}</Field>
          <Field label="Owner">{(id) => <Select id={id} value={f.ownerId ?? ""} onChange={(e) => setF({ ...f, ownerId: e.target.value || null })}>{state.users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</Select>}</Field>
        </div>
      </Modal>
    </div>
  );
}

/* ── KPIs ───────────────────────────────────────── */

export function KpisTab({ project }: { project: Project }) {
  const { state, actions } = useStore();
  const kpis = state.kpis.filter((k) => k.projectId === project.id);
  const objectives = state.objectives.filter((o) => o.projectId === project.id);
  const [open, setOpen] = useState(false);
  const blank = (): Omit<Kpi, "id"> => ({ projectId: project.id, name: "", unit: "%", current: 0, target: 100, direction: "higher" });
  const [f, setF] = useState(blank);

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-3">
        <SectionTitle right={<Button size="sm" onClick={() => { setF(blank()); setOpen(true); }}><Plus size={13} /> New KPI</Button>}>KPIs</SectionTitle>
        {kpis.length === 0 && <EmptyState title="No KPIs" body="Add a KPI so progress is measured, not guessed." />}
        <div className="grid gap-3 md:grid-cols-2">
          {kpis.map((k) => {
            const ok = kpiOnTarget(k);
            const prog = kpiProgress(k);
            const tone = ok ? "green" : prog < 0.5 ? "red" : "orange";
            return (
              <article key={k.id} className="flex flex-col gap-2.5 rounded-lg border border-line p-4">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-semibold">{k.name}</h3>
                  <Tag tone={tone}>{kpiGapLabel(k)}</Tag>
                </div>
                <div className="flex flex-wrap items-end gap-3 text-sm">
                  <label className="flex flex-col gap-1">
                    <span className="text-xs text-muted">Current{k.unit && ` (${k.unit})`}</span>
                    <Input type="number" step="any" value={k.current} onChange={(e) => actions.updateKpi(k.id, { current: Number(e.target.value) })} className="w-28" />
                  </label>
                  <span className="pb-1.5 text-muted">
                    target {fmtKpi(k.target, k.unit)} · {k.direction === "lower" ? "↓ lower" : "↑ higher"} is better
                  </span>
                </div>
                <Progress value={prog} tone={tone} label={`${k.name} progress`} />
              </article>
            );
          })}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <SectionTitle right={<span className="text-[13px] text-muted">{objectives.filter((o) => o.kpiIds.length).length} of {objectives.length} measured</span>}>Objectives</SectionTitle>
        <ul className="border-t border-line">
          {objectives.map((o) => (
            <li key={o.id} className="flex flex-wrap items-center gap-3 border-b border-line py-2.5 text-sm">
              <span className="min-w-[200px] flex-1">{o.title}</span>
              {o.kpiIds.length ? (
                o.kpiIds.map((id) => <Tag key={id} tone="blue">{byId(state.kpis, id)?.name}</Tag>)
              ) : (
                <>
                  <Tag tone="yellow">No KPI</Tag>
                  <Select aria-label={`Link a KPI to ${o.title}`} className="h-7 w-48 text-[13px]" value="" onChange={(e) => e.target.value && actions.linkObjective(o.id, e.target.value)}>
                    <option value="">Link a KPI…</option>
                    {kpis.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
                  </Select>
                </>
              )}
            </li>
          ))}
          {objectives.length === 0 && <li className="py-3 text-sm text-muted">No objectives recorded.</li>}
        </ul>
      </section>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="New KPI"
        footer={
          <>
            <Button onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="primary" disabled={!f.name.trim()} onClick={() => { actions.addKpi({ ...f, name: f.name.trim() }); setOpen(false); }}>Add KPI</Button>
          </>
        }
      >
        <Field label="Name">{(id) => <Input id={id} autoFocus value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />}</Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Unit" hint="%, min, users…">{(id) => <Input id={id} value={f.unit} onChange={(e) => setF({ ...f, unit: e.target.value })} />}</Field>
          <Field label="Better when">{(id) => <Select id={id} value={f.direction} onChange={(e) => setF({ ...f, direction: e.target.value as Kpi["direction"] })}><option value="higher">Higher</option><option value="lower">Lower</option></Select>}</Field>
          <Field label="Current">{(id) => <Input id={id} type="number" step="any" value={f.current} onChange={(e) => setF({ ...f, current: Number(e.target.value) })} />}</Field>
          <Field label="Target">{(id) => <Input id={id} type="number" step="any" value={f.target} onChange={(e) => setF({ ...f, target: Number(e.target.value) })} />}</Field>
        </div>
      </Modal>
    </div>
  );
}

/* ── People ─────────────────────────────────────── */

const ROLE_GATE: Record<GateRole, string> = Object.fromEntries(
  GATE_ROLES.map((r) => [r, (Object.entries(GATE_APPROVER).find(([, role]) => role === r)?.[0] as string) ?? "—"]),
) as Record<GateRole, string>;

export function PeopleTab({ project }: { project: Project }) {
  const { state, actions } = useStore();
  const self = selfApprovalRoles(project);
  const assigned = GATE_ROLES.filter((r) => project.roles[r]).length;

  return (
    <div className="flex flex-col gap-4">
      <p className="text-[13px] text-muted">
        {assigned} of {GATE_ROLES.length} gate roles assigned. Each role approves one step of the lifecycle. The Tech Lead shouldn&apos;t also approve Testing or later, or they sign off their own work.
      </p>
      <div className="overflow-x-auto">
        <table className="data-table min-w-[640px]">
          <thead>
            <tr>
              <th scope="col" style={{ width: "24%" }}>Role</th>
              <th scope="col" style={{ width: "24%" }}>Approves move to</th>
              <th scope="col" style={{ width: "32%" }}>Person</th>
              <th scope="col" style={{ width: "20%" }}><span className="sr-only">Warnings</span></th>
            </tr>
          </thead>
          <tbody>
            {GATE_ROLES.map((r) => (
              <tr key={r}>
                <td className="font-medium">{r}</td>
                <td className="text-muted">{ROLE_GATE[r]}</td>
                <td>
                  <Select aria-label={`${r} for ${project.name}`} value={project.roles[r] ?? ""} onChange={(e) => actions.assignRole(project.id, r, e.target.value || null)} className="h-7 text-[13px]">
                    <option value="">Unassigned</option>
                    {state.users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                  </Select>
                </td>
                <td className="text-right">
                  {self.includes(r) && <Tag tone="orange">Self-approval</Tag>}
                  {!project.roles[r] && <Tag tone="gray">Needed</Tag>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ── Settings (details, GitHub, environments) ───── */

export function SettingsTab({ project }: { project: Project }) {
  const { state, actions } = useStore();
  const [f, setF] = useState(project);
  useEffect(() => setF(project), [project]);
  const [env, setEnv] = useState<Omit<Environment, "id">>({ name: "", url: "", status: "Healthy" });
  const dirty = JSON.stringify(f) !== JSON.stringify(project);

  return (
    <div className="flex max-w-2xl flex-col gap-8">
      <section className="flex flex-col gap-4">
        <SectionTitle>Details</SectionTitle>
        <Field label="Name">{(id) => <Input id={id} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />}</Field>
        <Field label="Description">{(id) => <Input id={id} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />}</Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Status">{(id) => <Select id={id} value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as Project["status"] })}>{["Active", "On hold", "Completed"].map((s) => <option key={s}>{s}</option>)}</Select>}</Field>
          <Field label="Client">{(id) => <Select id={id} value={f.clientId} onChange={(e) => setF({ ...f, clientId: e.target.value })}>{state.clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>}</Field>
          <Field label="Lead">{(id) => <Select id={id} value={f.leadId} onChange={(e) => setF({ ...f, leadId: e.target.value })}>{state.users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</Select>}</Field>
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <SectionTitle right={f.github.repo ? <Tag tone="green">Connected</Tag> : <Tag tone="gray">Not connected</Tag>}>GitHub</SectionTitle>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Repository" hint="owner/name">{(id) => <Input id={id} value={f.github.repo} placeholder="owner/repository" onChange={(e) => setF({ ...f, github: { ...f.github, repo: e.target.value } })} />}</Field>
          <Field label="Item code prefix" hint="Used for new backlog items">{(id) => <Input id={id} value={f.github.prefix} onChange={(e) => setF({ ...f, github: { ...f.github, prefix: e.target.value.toUpperCase() } })} />}</Field>
        </div>
        <label className="flex items-center gap-2.5 text-sm">
          <input type="checkbox" className="size-4 accent-[var(--accent)]" checked={f.github.autoExport} onChange={(e) => setF({ ...f, github: { ...f.github, autoExport: e.target.checked } })} />
          Export backlog to GitHub Projects automatically
        </label>
      </section>

      <div className="flex gap-2">
        <Button variant="primary" disabled={!dirty} onClick={() => actions.updateProject(project.id, f)}>Save changes</Button>
        <Button disabled={!dirty} onClick={() => setF(project)}>Discard</Button>
      </div>

      <section className="flex flex-col gap-4">
        <SectionTitle>Environments</SectionTitle>
        {project.environments.length === 0 ? (
          <p className="text-sm text-muted">No environments yet. Add staging and production so the team can find them.</p>
        ) : (
          <ul className="border-t border-line">
            {project.environments.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center gap-3 border-b border-line py-2.5 text-sm">
                <span className="w-28 font-medium">{e.name}</span>
                <a href={e.url} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate text-link hover:underline">{e.url}</a>
                <StatusTag status={e.status} />
                <Button variant="ghost" size="sm" aria-label={`Remove ${e.name}`} onClick={() => actions.updateProject(project.id, { environments: project.environments.filter((x) => x.id !== e.id) })}>
                  <Trash2 size={14} />
                </Button>
              </li>
            ))}
          </ul>
        )}
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!env.name.trim()) return;
            actions.updateProject(project.id, { environments: [...project.environments, { ...env, id: `e-${Date.now()}` }] });
            setEnv({ name: "", url: "", status: "Healthy" });
          }}
        >
          <Field label="Name">{(id) => <Input id={id} value={env.name} onChange={(e) => setEnv({ ...env, name: e.target.value })} placeholder="Staging" className="w-36" />}</Field>
          <Field label="URL">{(id) => <Input id={id} type="url" value={env.url} onChange={(e) => setEnv({ ...env, url: e.target.value })} placeholder="https://" className="w-64" />}</Field>
          <Button type="submit" disabled={!env.name.trim()}>
            <Plus size={14} /> Add
          </Button>
        </form>
      </section>
    </div>
  );
}
