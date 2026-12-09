"use client";

import { useEffect, useState } from "react";
import { ChevronRight, Plus, Trash2, UserRound, X } from "lucide-react";
import { useStore } from "@/lib/store";
import { fmtKpi, kpiGapLabel, kpiOnTarget, kpiProgress, traceability } from "@/lib/selectors";
import type { Kpi, Project } from "@/lib/types";
import { Button, Field, Hint, IconButton, Input, Modal, Progress, SectionTitle, Select, Tag, Textarea, cx } from "../ui";

export function StrategyTab({ project, openItem }: { project: Project; openItem: (id: string) => void }) {
  const { state, actions } = useStore();
  const t = traceability(state, project.id);
  const [vision, setVision] = useState(project.vision);
  const [newObj, setNewObj] = useState("");
  const [kpiModal, setKpiModal] = useState<{ objectiveId: string | null } | null>(null);
  const [persona, setPersona] = useState(false);
  useEffect(() => {
    setVision(project.vision);
  }, [project.vision]);

  const chain = [
    { label: "Vision", n: project.vision ? 1 : 0, gap: project.vision ? null : "Not written" },
    { label: "Objectives", n: t.objectives.length, gap: t.objectivesNoKpi.length ? `${t.objectivesNoKpi.length} without a KPI` : null },
    { label: "KPIs", n: t.kpis.length, gap: t.kpisNoItems.length ? `${t.kpisNoItems.length} with no work linked` : null },
    { label: "Milestones", n: t.milestones.length, gap: null },
    { label: "Releases", n: t.releases.length, gap: t.releasesNoMilestone.length ? `${t.releasesNoMilestone.length} without a milestone` : null },
    { label: "Items", n: t.items.length, gap: t.itemsNoKpi.length ? `${t.itemsNoKpi.length} not linked to a KPI` : null },
  ];
  const coverage = t.items.length ? Math.round(((t.items.length - t.itemsNoKpi.length) / t.items.length) * 100) : 0;

  return (
    <div className="flex flex-col gap-9">
      <section className="flex flex-col gap-3">
        <SectionTitle hint="Why this project exists">Vision</SectionTitle>
        <Textarea
          value={vision}
          onChange={(e) => setVision(e.target.value)}
          onBlur={() => vision !== project.vision && actions.updateProject(project.id, { vision }, true)}
          placeholder="Who is this for, what changes for them, and how will you know? Two or three sentences."
          aria-label="Vision"
          className="quiet-field -mx-2.5 min-h-[72px] resize-none text-[15px] [field-sizing:content]"
        />
      </section>

      <section className="flex flex-col gap-3">
        <SectionTitle hint={<span className="inline-flex items-center gap-1">{coverage}% of items trace to a KPI <Hint term="chain" /></span>}>The chain</SectionTitle>
        <ol className="flex flex-wrap items-stretch gap-1.5">
          {chain.map((c, i) => (
            <li key={c.label} className="flex items-center gap-1.5">
              <div className="flex min-w-[118px] flex-col gap-0.5 rounded-lg border border-line px-3 py-2.5">
                <span className="text-xs text-muted">{c.label}</span>
                <span className="text-lg font-semibold tabular-nums">{c.n}</span>
                <span className={cx("text-[11px]", c.gap ? "text-tone-orange" : "text-tone-green")}>{c.gap ?? "All linked"}</span>
              </div>
              {i < chain.length - 1 && <ChevronRight size={16} className="text-faint" aria-hidden="true" />}
            </li>
          ))}
        </ol>
        <p className="text-[13px] text-muted">Each link should connect to the next. Anything orange is work that can&apos;t yet be traced back to why it exists.</p>
      </section>

      <section className="flex flex-col gap-4">
        <SectionTitle right={<Button size="sm" onClick={() => setKpiModal({ objectiveId: null })}><Plus size={13} /> KPI</Button>}>Objectives and KPIs</SectionTitle>
        <ul className="flex flex-col gap-3">
          {t.objectives.map((o) => {
            const kpis = t.kpis.filter((k) => k.objectiveId === o.id);
            return (
              <li key={o.id} className="group rounded-lg border border-line p-4">
                <div className="flex items-center gap-2">
                  <input
                    aria-label="Objective"
                    defaultValue={o.title}
                    onBlur={(e) => e.target.value.trim() && e.target.value !== o.title && actions.updateObjective(o.id, e.target.value.trim())}
                    className="min-w-0 flex-1 bg-transparent text-[15px] font-medium outline-none"
                  />
                  {kpis.length === 0 && <Tag tone="yellow">Not measured</Tag>}
                  <IconButton label="Delete objective" className="size-7 opacity-0 group-hover:opacity-100" onClick={() => actions.deleteObjective(o.id)}><Trash2 size={14} /></IconButton>
                </div>
                <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                  {kpis.map((k) => <KpiCard key={k.id} k={k} />)}
                  <button type="button" onClick={() => setKpiModal({ objectiveId: o.id })} className="press flex min-h-[92px] items-center justify-center gap-1.5 rounded-lg border border-dashed border-line text-[13px] text-muted hover:bg-hover hover:text-text">
                    <Plus size={14} /> Add a KPI for this objective
                  </button>
                </div>
              </li>
            );
          })}
          {t.kpis.filter((k) => !k.objectiveId).map((k) => (
            <li key={k.id}><KpiCard k={k} /></li>
          ))}
        </ul>
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (newObj.trim()) { actions.addObjective({ projectId: project.id, title: newObj.trim() }); setNewObj(""); } }}>
          <Input value={newObj} onChange={(e) => setNewObj(e.target.value)} placeholder="Add an objective, e.g. “Cut onboarding time in half”" aria-label="New objective" />
          <Button type="submit" disabled={!newObj.trim()}>Add</Button>
        </form>
      </section>

      {(t.itemsNoKpi.length > 0 || t.releasesNoMilestone.length > 0 || t.itemsNoCriteria.length > 0) && (
        <section className="flex flex-col gap-3">
          <SectionTitle hint="Fix these to close the chain">Gaps</SectionTitle>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <GapList title="Items not linked to a KPI" items={t.itemsNoKpi.map((i) => ({ id: i.id, label: `${i.code} ${i.title}` }))} onOpen={openItem} />
            <GapList title="Items without acceptance criteria" items={t.itemsNoCriteria.map((i) => ({ id: i.id, label: `${i.code} ${i.title}` }))} onOpen={openItem} />
            <GapList title="Releases without a milestone" items={t.releasesNoMilestone.map((r) => ({ id: r.id, label: `v${r.version} ${r.name}` }))} />
          </div>
        </section>
      )}

      <section className="flex flex-col gap-3">
        <SectionTitle hint="Who the work is for" right={<Button size="sm" onClick={() => setPersona(true)}><Plus size={13} /> Persona</Button>}>Personas</SectionTitle>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {state.personas.filter((p) => p.projectId === project.id).map((p) => {
            const used = state.items.filter((i) => i.personaId === p.id).length;
            return (
              <div key={p.id} className="group rounded-lg border border-line p-4">
                <div className="flex items-center gap-2.5">
                  <span className="flex size-8 items-center justify-center rounded-full bg-tone-blue-bg text-tone-blue"><UserRound size={16} /></span>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium">{p.name}</div>
                    <div className="text-xs text-muted">{p.role} · primary actor on {used} items</div>
                  </div>
                  <IconButton label="Delete persona" className="size-7 opacity-0 group-hover:opacity-100" onClick={() => actions.deletePersona(p.id)}><X size={14} /></IconButton>
                </div>
                <dl className="mt-3 grid gap-1.5 text-[13px]">
                  <div><dt className="inline text-muted">Wants: </dt><dd className="inline">{p.goals}</dd></div>
                  <div><dt className="inline text-muted">Struggles with: </dt><dd className="inline">{p.pains}</dd></div>
                </dl>
              </div>
            );
          })}
        </div>
      </section>

      <KpiModal open={!!kpiModal} objectiveId={kpiModal?.objectiveId ?? null} project={project} onClose={() => setKpiModal(null)} />
      <PersonaModal open={persona} project={project} onClose={() => setPersona(false)} />
    </div>
  );
}

function KpiCard({ k }: { k: Kpi }) {
  const { actions } = useStore();
  const ok = kpiOnTarget(k);
  const prog = kpiProgress(k);
  const tone = ok ? "green" : prog < 0.5 ? "red" : "orange";
  return (
    <div className="flex flex-col gap-2 rounded-lg bg-side p-3.5">
      <div className="flex items-start justify-between gap-2">
        <span className="text-sm font-medium">{k.name}</span>
        <Tag tone={tone}>{kpiGapLabel(k)}</Tag>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-[13px] text-muted">
        <label className="flex items-center gap-1.5">
          <span className="sr-only">Current value</span>
          <input type="number" step="any" aria-label={`${k.name} current value`} title="Click to update the measured value" value={k.current} onChange={(e) => actions.updateKpi(k.id, { current: Number(e.target.value) })} className="quiet-field h-7 w-20 rounded border px-1.5 text-sm font-semibold tabular-nums text-text focus:outline-none" />
        </label>
        <span>
          of {fmtKpi(k.target, k.unit)} · {k.direction === "lower" ? "↓ lower" : "↑ higher"} is better
        </span>
      </div>
      <Progress value={prog} tone={tone} label={`${k.name} progress`} />
    </div>
  );
}

function GapList({ title, items, onOpen }: { title: string; items: { id: string; label: string }[]; onOpen?: (id: string) => void }) {
  return (
    <div className="rounded-lg border border-line p-3.5">
      <div className="mb-2 flex items-center justify-between text-[13px] font-medium">
        {title}
        <Tag tone={items.length ? "orange" : "green"}>{items.length}</Tag>
      </div>
      {items.length === 0 ? (
        <p className="text-xs text-muted">None</p>
      ) : (
        <ul className="flex max-h-40 flex-col overflow-y-auto">
          {items.map((i) => (
            <li key={i.id}>
              {onOpen ? (
                <button type="button" onClick={() => onOpen(i.id)} className="w-full truncate rounded px-1.5 py-1 text-left text-[13px] hover:bg-hover">{i.label}</button>
              ) : (
                <span className="block truncate px-1.5 py-1 text-[13px]">{i.label}</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function KpiModal({ open, onClose, project, objectiveId }: { open: boolean; onClose: () => void; project: Project; objectiveId: string | null }) {
  const { state, actions } = useStore();
  const blank = () => ({ name: "", unit: "%", current: 0, target: 100, direction: "higher" as Kpi["direction"], objectiveId });
  const [f, setF] = useState(blank);
  useEffect(() => {
    if (open) setF(blank());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  return (
    <Modal open={open} onClose={onClose} title="New KPI" footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" disabled={!f.name.trim()} onClick={() => { actions.addKpi({ ...f, name: f.name.trim(), projectId: project.id }); onClose(); }}>Add KPI</Button></>}>
      <Field label="Name">{(id) => <Input id={id} autoFocus value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="e.g. Time to provision a VM" />}</Field>
      <Field label="Objective">
        {(id) => (
          <Select id={id} value={f.objectiveId ?? ""} onChange={(e) => setF({ ...f, objectiveId: e.target.value || null })}>
            <option value="">None</option>
            {state.objectives.filter((o) => o.projectId === project.id).map((o) => <option key={o.id} value={o.id}>{o.title}</option>)}
          </Select>
        )}
      </Field>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Unit" hint="%, min, users…">{(id) => <Input id={id} value={f.unit} onChange={(e) => setF({ ...f, unit: e.target.value })} />}</Field>
        <Field label="Better when">{(id) => <Select id={id} value={f.direction} onChange={(e) => setF({ ...f, direction: e.target.value as Kpi["direction"] })}><option value="higher">Higher</option><option value="lower">Lower</option></Select>}</Field>
        <Field label="Current">{(id) => <Input id={id} type="number" step="any" value={f.current} onChange={(e) => setF({ ...f, current: Number(e.target.value) })} />}</Field>
        <Field label="Target">{(id) => <Input id={id} type="number" step="any" value={f.target} onChange={(e) => setF({ ...f, target: Number(e.target.value) })} />}</Field>
      </div>
    </Modal>
  );
}

function PersonaModal({ open, onClose, project }: { open: boolean; onClose: () => void; project: Project }) {
  const { actions } = useStore();
  const [f, setF] = useState({ name: "", role: "", goals: "", pains: "" });
  useEffect(() => {
    if (open) setF({ name: "", role: "", goals: "", pains: "" });
  }, [open]);
  return (
    <Modal open={open} onClose={onClose} title="New persona" footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" disabled={!f.name.trim()} onClick={() => { actions.addPersona({ ...f, projectId: project.id }); onClose(); }}>Add persona</Button></>}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Name">{(id) => <Input id={id} autoFocus value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="e.g. Finance approver" />}</Field>
        <Field label="Role">{(id) => <Input id={id} value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })} />}</Field>
      </div>
      <Field label="What they want">{(id) => <Textarea id={id} value={f.goals} onChange={(e) => setF({ ...f, goals: e.target.value })} className="min-h-[60px]" />}</Field>
      <Field label="What gets in their way">{(id) => <Textarea id={id} value={f.pains} onChange={(e) => setF({ ...f, pains: e.target.value })} className="min-h-[60px]" />}</Field>
    </Modal>
  );
}
