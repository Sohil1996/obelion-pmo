"use client";

import { useEffect, useMemo, useState } from "react";
import { Plus, Search } from "lucide-react";
import { Avatar, Button, Chip, EmptyState, Field, InlineSelect, Input, Modal, Select, StatusTag, Tag, cx } from "../ui";
import { useStore } from "@/lib/store";
import { lateLabel } from "@/lib/dates";
import { byId, isItemOverdue, itemTargetDate } from "@/lib/selectors";
import { ITEM_STATUSES, PHASES, PRIORITIES, type BacklogItem, type ItemStatus, type Phase, type Priority, type Project } from "@/lib/types";

export function BacklogTab({ project, initialPhase, focusItem }: { project: Project; initialPhase?: string | null; focusItem?: string | null }) {
  const { state, actions } = useStore();
  const [phase, setPhase] = useState<Phase | "all">((PHASES as readonly string[]).includes(initialPhase ?? "") ? (initialPhase as Phase) : "all");
  const [status, setStatus] = useState<ItemStatus | "all" | "overdue">("all");
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);

  const items = useMemo(() => state.items.filter((i) => i.projectId === project.id), [state.items, project.id]);
  const shown = items.filter(
    (i) =>
      (phase === "all" || i.phase === phase) &&
      (status === "all" || (status === "overdue" ? isItemOverdue(state, i) : i.status === status)) &&
      (!q || `${i.code} ${i.title}`.toLowerCase().includes(q.toLowerCase())),
  );
  const releases = state.releases.filter((r) => r.projectId === project.id);

  useEffect(() => {
    if (!focusItem) return;
    const el = document.getElementById(`row-${focusItem}`);
    el?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [focusItem]);

  const active = [phase !== "all" && `phase ${phase}`, status !== "all" && (status === "overdue" ? "overdue" : `status ${status}`), q && `“${q}”`].filter(Boolean);

  return (
    <div className="flex flex-col gap-4">
      <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
        <Chip on={phase === "all"} onClick={() => setPhase("all")}>All {items.length}</Chip>
        {PHASES.map((p) => (
          <Chip key={p} on={phase === p} onClick={() => setPhase(p)}>
            {p} {items.filter((i) => i.phase === p).length}
          </Chip>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="relative">
          <span className="sr-only">Search backlog</span>
          <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-faint" aria-hidden="true" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search items" className="w-56 pl-8" />
        </label>
        <Select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value as typeof status)} className="w-auto">
          <option value="all">Any status</option>
          <option value="overdue">Overdue</option>
          {ITEM_STATUSES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </Select>
        <span className="flex-1 text-[13px] text-muted">
          Showing {shown.length} of {items.length}
          {active.length > 0 && (
            <>
              {" "}· {active.join(", ")} ·{" "}
              <button
                type="button"
                className="text-link hover:underline"
                onClick={() => {
                  setPhase("all");
                  setStatus("all");
                  setQ("");
                }}
              >
                Clear
              </button>
            </>
          )}
        </span>
        <Button variant="primary" onClick={() => setAdding(true)}>
          <Plus size={14} /> New item
        </Button>
      </div>

      {shown.length === 0 ? (
        <EmptyState title="No items match" body="Change the filters or add an item." />
      ) : (
        <div className="overflow-x-auto">
          <table className="data-table min-w-[900px]">
            <thead>
              <tr>
                <th scope="col" style={{ width: "34%" }}>Item</th>
                <th scope="col" style={{ width: "14%" }}>Phase</th>
                <th scope="col" style={{ width: "13%" }}>Status</th>
                <th scope="col" style={{ width: "10%" }}>Priority</th>
                <th scope="col" style={{ width: "15%" }}>Release</th>
                <th scope="col" style={{ width: "14%" }}>Owner</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((i) => {
                const overdue = isItemOverdue(state, i);
                const owner = byId(state.users, i.ownerId);
                return (
                  <tr key={i.id} id={`row-${i.id}`} className={cx(focusItem === i.id && "[&>td]:bg-tone-yellow-bg/50")}>
                    <td>
                      <div className="font-medium">{i.title}</div>
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
                        {i.code}
                        {overdue && <Tag tone="orange" className="h-[18px] px-1.5 text-[11px]">Overdue · {lateLabel(itemTargetDate(state, i)!)}</Tag>}
                      </div>
                    </td>
                    <td>
                      <InlineSelect aria-label={`Phase of ${i.title}`} value={i.phase} onChange={(e) => actions.updateItem(i.id, { phase: e.target.value as Phase })}>
                        {PHASES.map((p) => (
                          <option key={p}>{p}</option>
                        ))}
                      </InlineSelect>
                    </td>
                    <td>
                      <div className="flex items-center gap-1">
                        <span className={cx("size-2 shrink-0 rounded-full", i.status === "Blocked" ? "bg-fill-red" : i.status === "Done" ? "bg-fill-green" : i.status === "In progress" ? "bg-fill-blue" : "bg-faint")} aria-hidden="true" />
                        <InlineSelect aria-label={`Status of ${i.title}`} value={i.status} onChange={(e) => actions.updateItem(i.id, { status: e.target.value as ItemStatus })}>
                          {ITEM_STATUSES.map((s) => (
                            <option key={s}>{s}</option>
                          ))}
                        </InlineSelect>
                      </div>
                    </td>
                    <td>
                      <StatusTag status={i.priority} />
                    </td>
                    <td>
                      <InlineSelect aria-label={`Release of ${i.title}`} value={i.releaseId ?? ""} onChange={(e) => actions.updateItem(i.id, { releaseId: e.target.value || null })}>
                        <option value="">Unplanned</option>
                        {releases.map((r) => (
                          <option key={r.id} value={r.id}>v{r.version}</option>
                        ))}
                      </InlineSelect>
                    </td>
                    <td>
                      {owner ? (
                        <span className="flex items-center gap-2">
                          <Avatar name={owner.name} tone={owner.tone} size={20} />
                          <span className="truncate">{owner.name.split(" ")[0]}</span>
                        </span>
                      ) : (
                        <span className="text-muted">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <NewItemModal open={adding} onClose={() => setAdding(false)} project={project} defaultPhase={phase === "all" ? "Requirements" : phase} />
    </div>
  );
}

function NewItemModal({ open, onClose, project, defaultPhase }: { open: boolean; onClose: () => void; project: Project; defaultPhase: Phase }) {
  const { state, actions } = useStore();
  const blank = (): Omit<BacklogItem, "id" | "code"> => ({
    projectId: project.id,
    title: "",
    phase: defaultPhase,
    status: "Todo",
    priority: "Medium",
    releaseId: null,
    ownerId: state.currentUserId,
    kpiId: null,
  });
  const [f, setF] = useState(blank);
  useEffect(() => {
    if (open) setF(blank());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const save = () => {
    if (!f.title.trim()) return;
    actions.addItem({ ...f, title: f.title.trim() });
    onClose();
  };
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`New item in ${project.name}`}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" disabled={!f.title.trim()} onClick={save}>Add item</Button>
        </>
      }
    >
      <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <Field label="Title">{(id) => <Input id={id} autoFocus value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="Describe the outcome" />}</Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Phase">
            {(id) => (
              <Select id={id} value={f.phase} onChange={(e) => setF({ ...f, phase: e.target.value as Phase })}>
                {PHASES.map((p) => <option key={p}>{p}</option>)}
              </Select>
            )}
          </Field>
          <Field label="Priority">
            {(id) => (
              <Select id={id} value={f.priority} onChange={(e) => setF({ ...f, priority: e.target.value as Priority })}>
                {PRIORITIES.map((p) => <option key={p}>{p}</option>)}
              </Select>
            )}
          </Field>
          <Field label="Release">
            {(id) => (
              <Select id={id} value={f.releaseId ?? ""} onChange={(e) => setF({ ...f, releaseId: e.target.value || null })}>
                <option value="">Unplanned</option>
                {state.releases.filter((r) => r.projectId === project.id).map((r) => (
                  <option key={r.id} value={r.id}>v{r.version} · {r.name}</option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Owner">
            {(id) => (
              <Select id={id} value={f.ownerId ?? ""} onChange={(e) => setF({ ...f, ownerId: e.target.value || null })}>
                <option value="">Nobody</option>
                {state.users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
              </Select>
            )}
          </Field>
        </div>
        <button type="submit" hidden />
      </form>
    </Modal>
  );
}
