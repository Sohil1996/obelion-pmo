"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useListKeys } from "@/lib/hooks";
import { CornerDownRight, Gavel, Lock, Plus, Search } from "lucide-react";
import { useStore } from "@/lib/store";
import { formatDate } from "@/lib/dates";
import { byId } from "@/lib/selectors";
import type { Decision } from "@/lib/types";
import { Avatar, Button, Chip, EmptyState, Field, Input, Modal, ProjectIcon, Select, StatusTag, Tag, Textarea, cx } from "./ui";

export function DecisionLog({ projectId, focusId }: { projectId?: string; focusId?: string | null }) {
  const { state } = useStore();
  const [source, setSource] = useState<"all" | Decision["source"]>("all");
  const [q, setQ] = useState("");
  const [showSuperseded, setShowSuperseded] = useState(true);
  const [recording, setRecording] = useState<{ supersedes: string | null } | null>(null);

  const all = useMemo(() => state.decisions.filter((d) => !projectId || d.projectId === projectId).sort((a, b) => b.number - a.number), [state.decisions, projectId]);
  const shown = all.filter((d) => (source === "all" || d.source === source) && (showSuperseded || !d.supersededBy) && (!q || `${d.title} ${d.rationale}`.toLowerCase().includes(q.toLowerCase())));

  const noop = useCallback(() => {}, []);
  const { cursor } = useListKeys(shown, noop);
  useEffect(() => {
    if (focusId) document.getElementById(`dec-${focusId}`)?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [focusId]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
          {(["all", "Manual", "Gate", "AI"] as const).map((s) => (
            <Chip key={s} on={source === s} onClick={() => setSource(s)}>
              {s === "all" ? "All" : s} {s === "all" ? all.length : all.filter((d) => d.source === s).length}
            </Chip>
          ))}
        </div>
        <label className="relative">
          <span className="sr-only">Search decisions</span>
          <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-faint" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search decisions" className="w-52 pl-8" />
        </label>
        <label className="flex items-center gap-2 text-[13px] text-muted">
          <input type="checkbox" checked={showSuperseded} onChange={(e) => setShowSuperseded(e.target.checked)} className="accent-[var(--accent)]" />
          Show superseded
        </label>
        <span className="flex-1" />
        <Button variant="primary" onClick={() => setRecording({ supersedes: null })}>
          <Plus size={14} /> Record decision
        </Button>
      </div>
      <p className="flex items-center gap-1.5 text-[13px] text-muted">
        <Lock size={13} /> Decisions can&apos;t be edited. To change one, supersede it: the old record stays, linked to the new one.
      </p>

      {shown.length === 0 ? (
        all.length ? (
          <EmptyState icon={<Gavel size={22} />} title="No decisions match" body={q ? `Nothing matches “${q}” with these filters.` : "Try another source filter."} action={<Button onClick={() => { setQ(""); setSource("all"); setShowSuperseded(true); }}>Clear filters</Button>} />
        ) : (
          <EmptyState icon={<Gavel size={22} />} title="No decisions here yet" body="Record the calls that shape the work, with the alternatives you considered. Gate approvals are recorded automatically." />
        )
      ) : (
        <ol className="stagger flex flex-col gap-3">
          {shown.map((d, idx) => {
            const u = byId(state.users, d.decidedBy);
            const p = byId(state.projects, d.projectId);
            const rel = byId(state.releases, d.releaseId);
            const sup = byId(state.decisions, d.supersedes);
            const by = byId(state.decisions, d.supersededBy);
            return (
              <li key={d.id} id={`dec-${d.id}`} data-row-index={idx} className={cx("rounded-lg border border-line p-4 transition-colors", d.supersededBy && "bg-side/60", focusId === d.id && "ring-2 ring-accent/40", cursor === idx && "border-faint bg-hover")}>
                <div className="flex flex-wrap items-start gap-2">
                  <span className="mt-0.5 text-[13px] font-semibold tabular-nums text-muted">#{d.number}</span>
                  <h3 className={cx("min-w-[200px] flex-1 text-[15px] font-medium", d.supersededBy && "text-muted line-through decoration-faint")}>{d.title}</h3>
                  <StatusTag status={d.source} />
                  {d.supersededBy ? <Tag tone="gray">Superseded by #{by?.number}</Tag> : <Tag tone="green">Current</Tag>}
                </div>
                <p className="mt-2 text-sm leading-relaxed">{d.rationale}</p>
                {d.alternatives.length > 0 && (
                  <div className="mt-2 text-[13px] text-muted">
                    Considered: {d.alternatives.join(" · ")}
                  </div>
                )}
                {sup && (
                  <div className="mt-2 flex items-center gap-1.5 text-[13px] text-muted">
                    <CornerDownRight size={13} /> Replaces #{sup.number} “{sup.title}”
                  </div>
                )}
                <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                  <span className="flex items-center gap-1.5"><Avatar name={u?.name ?? "?"} tone={u?.tone} size={18} />{u?.name}</span>
                  <span>{formatDate(d.date)}</span>
                  {!projectId && p && <Link href={`/projects/${p.id}?tab=decisions`} className="flex items-center gap-1 hover:text-text"><ProjectIcon letter={p.letter} tone={p.tone} size={14} />{p.name}</Link>}
                  {rel && <Link href={`/projects/${rel.projectId}?tab=releases&release=${rel.id}`} className="hover:text-text hover:underline">v{rel.version}</Link>}
                  <span className="flex-1" />
                  {!d.supersededBy && d.source !== "Gate" && (
                    <button type="button" className="text-link hover:underline" onClick={() => setRecording({ supersedes: d.id })}>Supersede</button>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
      <RecordDecision open={!!recording} supersedes={recording?.supersedes ?? null} projectId={projectId} onClose={() => setRecording(null)} />
    </div>
  );
}

function RecordDecision({ open, onClose, supersedes, projectId }: { open: boolean; onClose: () => void; supersedes: string | null; projectId?: string }) {
  const { state, actions } = useStore();
  const old = byId(state.decisions, supersedes);
  const [f, setF] = useState({ title: "", rationale: "", alternatives: "", projectId: projectId ?? "", releaseId: "" });
  useEffect(() => {
    if (open) setF({ title: "", rationale: "", alternatives: "", projectId: old?.projectId ?? projectId ?? state.projects[0]!.id, releaseId: old?.releaseId ?? "" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={old ? `Supersede #${old.number}` : "Record a decision"}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            disabled={!f.title.trim() || !f.rationale.trim()}
            onClick={() => {
              actions.recordDecision({ title: f.title.trim(), rationale: f.rationale.trim(), alternatives: f.alternatives.split("\n").map((s) => s.trim()).filter(Boolean), projectId: f.projectId || null, releaseId: f.releaseId || null, source: "Manual", supersedes });
              onClose();
            }}
          >
            Record
          </Button>
        </>
      }
    >
      {old && <div className="rounded-md bg-callout px-3 py-2 text-[13px] text-muted">The old decision stays on record as superseded: “{old.title}”</div>}
      <Field label="Decision">{(id) => <Input id={id} autoFocus value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="What was decided, in one line" />}</Field>
      <Field label="Why">{(id) => <Textarea id={id} value={f.rationale} onChange={(e) => setF({ ...f, rationale: e.target.value })} placeholder="The reason, and the evidence behind it" />}</Field>
      <Field label="Alternatives considered" hint="One per line" optional>{(id) => <Textarea id={id} value={f.alternatives} onChange={(e) => setF({ ...f, alternatives: e.target.value })} className="min-h-[60px]" />}</Field>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Project">
          {(id) => (
            <Select id={id} value={f.projectId} disabled={!!projectId} onChange={(e) => setF({ ...f, projectId: e.target.value, releaseId: "" })}>
              {state.projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </Select>
          )}
        </Field>
        <Field label="Release" optional>
          {(id) => (
            <Select id={id} value={f.releaseId} onChange={(e) => setF({ ...f, releaseId: e.target.value })}>
              <option value="">None</option>
              {state.releases.filter((r) => r.projectId === f.projectId).map((r) => <option key={r.id} value={r.id}>v{r.version} {r.name}</option>)}
            </Select>
          )}
        </Field>
      </div>
    </Modal>
  );
}
