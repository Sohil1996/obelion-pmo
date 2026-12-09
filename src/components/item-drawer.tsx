"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, ExternalLink, GitBranch, Link2, Plus, Trash2, X } from "lucide-react";
import { useStore } from "@/lib/store";
import { formatDate, formatDateTime } from "@/lib/dates";
import { byId, isItemOverdue, itemStage, itemTarget } from "@/lib/selectors";
import { ITEM_PHASES, ITEM_TYPES, PRIORITIES, type BacklogItem, type ItemPhase, type ItemType, type Priority } from "@/lib/types";
import { Avatar, Button, Drawer, Hint, IconButton, InlineSelect, Input, PriorityIcon, SavedTick, StatusTag, Switch, Tag, Textarea, TypeIcon, cx } from "./ui";

export function ItemDrawer({ itemId, onClose }: { itemId: string | null; onClose: () => void }) {
  const { state, actions } = useStore();
  const it = byId(state.items, itemId);
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [newAc, setNewAc] = useState("");
  const [comment, setComment] = useState("");
  const [sendBack, setSendBack] = useState<string | null>(null);

  useEffect(() => {
    if (it) {
      setTitle(it.title);
      setDesc(it.description);
      setSendBack(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [it?.id]);

  if (!it) return null;
  const p = byId(state.projects, it.projectId)!;
  const pi = ITEM_PHASES.indexOf(it.phase);
  const prev = pi > 0 ? ITEM_PHASES[pi - 1] : null;
  const next = pi < ITEM_PHASES.length - 1 ? ITEM_PHASES[pi + 1] : null;
  const set = (patch: Partial<BacklogItem>) => actions.updateItem(it.id, patch);
  const projectItems = state.items.filter((i) => i.projectId === it.projectId && i.id !== it.id);
  const epics = projectItems.filter((i) => i.type === "Epic");
  const deps = it.dependsOn.map((d) => byId(state.items, d)).filter(Boolean) as BacklogItem[];
  const backlinks = state.items.filter((i) => i.dependsOn.includes(it.id) || i.epicId === it.id);
  const overdue = isItemOverdue(state, it);
  const target = itemTarget(state, it);

  const Row = ({ label, children }: { label: string; children: React.ReactNode }) => (
    <div className="contents">
      <dt className="py-1.5 text-[13px] text-muted">{label}</dt>
      <dd className="flex min-h-8 min-w-0 items-center">{children}</dd>
    </div>
  );

  return (
    <Drawer
      open
      onClose={onClose}
      width={620}
      label={`${it.code} ${it.title}`}
      title={
        <div className="flex flex-wrap items-center gap-2 text-[13px] text-muted">
          <span className="inline-flex items-center gap-1.5 text-text"><TypeIcon type={it.type} /> {it.type}</span>
          <span className="text-faint">·</span>
          <span className="font-medium tabular-nums">{it.code}</span>
          <span>·</span>
          <Link href={`/projects/${p.id}`} onClick={onClose} className="hover:text-text hover:underline">{p.name}</Link>
          {it.github && (
            <a href={`https://github.com/${p.github.repo}/issues/${it.github.number}`} target="_blank" rel="noreferrer" className="ml-1 inline-flex items-center gap-1 rounded border border-line px-1.5 py-0.5 text-xs hover:bg-hover hover:text-text">
              <GitBranch size={12} /> #{it.github.number} · {it.github.state}
            </a>
          )}
          {it.source !== "Internal" && <StatusTag status={it.source} />}
        </div>
      }
      footer={
        <>
          <Button variant="danger" size="sm" onClick={() => { actions.deleteItem(it.id); onClose(); }}>
            <Trash2 size={13} /> Delete
          </Button>
          <span className="flex-1 text-right"><SavedTick signal={it} /></span>
        </>
      }
    >
      <div className="flex flex-col gap-6 px-5 py-5">
        <textarea
          aria-label="Title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onBlur={() => title.trim() && title !== it.title && set({ title: title.trim() })}
          rows={1}
          className="w-full resize-none bg-transparent text-[22px] font-semibold leading-snug outline-none [field-sizing:content]"
        />

        {/* Phase walk with advance / send back */}
        <div className="flex flex-col gap-2.5">
          <ol className="grid grid-cols-5 gap-1.5" aria-label={`Phase: ${it.phase}`}>
            {ITEM_PHASES.map((ph, i) => (
              <li key={ph} className="flex min-w-0 flex-col gap-1.5">
                <button type="button" onClick={() => set({ phase: ph })} aria-label={`Move to ${ph}`} className={cx("h-1.5 rounded-full transition-colors duration-300", i < pi ? "bg-fill-green" : i === pi ? "bg-accent" : "bg-tone-gray-bg hover:bg-faint")} />
                <span className={cx("truncate text-[11px]", i === pi ? "font-semibold text-text" : "text-muted")}>{ph}</span>
              </li>
            ))}
          </ol>
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex-1 text-[13px] text-muted">
              {itemStage(state, it)}
              {target && <> · release target {formatDate(target)}</>}
              {overdue && <span className="text-tone-red"> · overdue</span>}
            </span>
            {it.phase === "Testing" && (
              <Button size="sm" onClick={() => setSendBack("")}>
                <ArrowLeft size={13} /> Send back
              </Button>
            )}
            {prev && it.phase !== "Testing" && (
              <Button size="sm" variant="ghost" onClick={() => set({ phase: prev })}>
                <ArrowLeft size={13} /> {prev}
              </Button>
            )}
            {next && (
              <Button size="sm" variant="primary" onClick={() => set({ phase: next })}>
                Advance to {next} <ArrowRight size={13} />
              </Button>
            )}
          </div>
          {sendBack !== null && (
            <form
              className="anim-enter flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (!sendBack.trim()) return;
                actions.sendBack(it.id, sendBack.trim());
                setSendBack(null);
              }}
            >
              <Input autoFocus value={sendBack} onChange={(e) => setSendBack(e.target.value)} placeholder="Why it goes back (e.g. fails on Safari 17)" aria-label="Reason for sending back" />
              <Button type="submit" variant="primary" disabled={!sendBack.trim()}>Send back</Button>
              <IconButton label="Cancel" onClick={() => setSendBack(null)}><X size={15} /></IconButton>
            </form>
          )}
        </div>

        <dl className="grid grid-cols-[120px_minmax(0,1fr)] gap-x-2">
          <Row label="Status">
            <span className="flex items-center gap-2 px-1.5 text-sm">
              <StatusTag status={it.status} />
              <span className="text-xs text-faint">{it.status === "Blocked" ? (it.blockedSince ? `since ${formatDate(it.blockedSince, { year: false })}` : "") : "follows the phase"}</span>
            </span>
          </Row>
          <Row label="Blocked">
            <span className="flex items-center gap-2 px-1.5">
              <Switch label="Blocked" checked={it.status === "Blocked"} onChange={(v) => set({ status: v ? "Blocked" : "In progress" })} />
              <span className="text-xs text-muted">{it.status === "Blocked" ? "Shows on Home and in the gate checks until cleared" : "Turn on if something outside the team stops this"}</span>
            </span>
          </Row>
          <Row label="Type">
            <InlineSelect aria-label="Type" value={it.type} onChange={(e) => set({ type: e.target.value as ItemType })}>
              {ITEM_TYPES.map((s) => <option key={s}>{s}</option>)}
            </InlineSelect>
          </Row>
          <Row label="Priority">
            <span className="pl-1.5"><PriorityIcon priority={it.priority} /></span>
            <InlineSelect aria-label="Priority" value={it.priority} onChange={(e) => set({ priority: e.target.value as Priority })}>
              {PRIORITIES.map((s) => <option key={s}>{s}</option>)}
            </InlineSelect>
          </Row>
          <Row label="Owner">
            <InlineSelect aria-label="Owner" value={it.ownerId ?? ""} onChange={(e) => set({ ownerId: e.target.value || null })}>
              <option value="">Nobody</option>
              {state.users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
            </InlineSelect>
          </Row>
          <Row label="Release">
            <InlineSelect aria-label="Release" value={it.releaseId ?? ""} onChange={(e) => set({ releaseId: e.target.value || null })}>
              <option value="">Unplanned</option>
              {state.releases.filter((r) => r.projectId === p.id).map((r) => <option key={r.id} value={r.id}>v{r.version} · {r.name} ({r.phase})</option>)}
            </InlineSelect>
          </Row>
          {it.type !== "Epic" && (
            <Row label="Epic">
              <InlineSelect aria-label="Epic" value={it.epicId ?? ""} onChange={(e) => set({ epicId: e.target.value || null })}>
                <option value="">None</option>
                {epics.map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}
              </InlineSelect>
            </Row>
          )}
          <Row label="Primary actor">
            <InlineSelect aria-label="Persona" value={it.personaId ?? ""} onChange={(e) => set({ personaId: e.target.value || null })}>
              <option value="">No persona</option>
              {state.personas.filter((x) => x.projectId === p.id).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </InlineSelect>
          </Row>
          <Row label="Moves KPI">
            <InlineSelect aria-label="KPI" value={it.kpiId ?? ""} onChange={(e) => set({ kpiId: e.target.value || null })}>
              <option value="">{it.epicId && byId(state.items, it.epicId)?.kpiId ? `Inherits: ${byId(state.kpis, byId(state.items, it.epicId)?.kpiId)?.name}` : "Not linked"}</option>
              {state.kpis.filter((k) => k.projectId === p.id).map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
            </InlineSelect>
          </Row>
          <Row label="Points">
            <InlineSelect aria-label="Points" value={it.points ?? ""} onChange={(e) => set({ points: e.target.value ? Number(e.target.value) : null })}>
              <option value="">—</option>
              {[1, 2, 3, 5, 8, 13].map((n) => <option key={n} value={n}>{n}</option>)}
            </InlineSelect>
          </Row>
        </dl>

        <section className="flex flex-col gap-2">
          <h3 className="text-[13px] font-semibold">Description</h3>
          <Textarea value={desc} onChange={(e) => setDesc(e.target.value)} onBlur={() => desc !== it.description && set({ description: desc })} placeholder="What and why, in a few sentences" className="quiet-field -mx-2.5 resize-none [field-sizing:content]" />
        </section>

        <section className="flex flex-col gap-2">
          <h3 className="flex items-center gap-2 text-[13px] font-semibold">
            Acceptance criteria
            <Hint text="Testable conditions that prove the item works. Every item needs at least one before its release can leave Planning." />
            {it.acceptance.length === 0 && <Tag tone="yellow">Needed before the release leaves Planning</Tag>}
          </h3>
          <ul className="flex flex-col gap-1">
            {it.acceptance.map((a, i) => (
              <li key={i} className="group flex items-start gap-2 rounded-md px-1 py-1 text-sm hover:bg-hover">
                <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-faint" />
                <span className="flex-1">{a}</span>
                <IconButton label="Remove criterion" className="size-6 opacity-0 group-hover:opacity-100" onClick={() => set({ acceptance: it.acceptance.filter((_, j) => j !== i) })}>
                  <X size={13} />
                </IconButton>
              </li>
            ))}
          </ul>
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (newAc.trim()) { set({ acceptance: [...it.acceptance, newAc.trim()] }); setNewAc(""); } }}>
            <Input value={newAc} onChange={(e) => setNewAc(e.target.value)} placeholder="Add a testable condition, e.g. “Loads in under 2 seconds”" aria-label="New acceptance criterion" />
            <Button type="submit" disabled={!newAc.trim()}><Plus size={14} /></Button>
          </form>
        </section>

        <section className="flex flex-col gap-2">
          <h3 className="text-[13px] font-semibold">Depends on</h3>
          {deps.map((d) => (
            <div key={d.id} className="flex items-center gap-2 text-sm">
              <Link2 size={13} className="text-faint" />
              <span className="flex-1 truncate">{d.code} {d.title}</span>
              <StatusTag status={d.status === "Blocked" ? "Blocked" : d.phase} />
              <IconButton label="Remove dependency" className="size-6" onClick={() => set({ dependsOn: it.dependsOn.filter((x) => x !== d.id) })}><X size={13} /></IconButton>
            </div>
          ))}
          <InlineSelect aria-label="Add dependency" value="" onChange={(e) => e.target.value && set({ dependsOn: [...it.dependsOn, e.target.value] })} className="self-start text-[13px] text-muted">
            <option value="">+ Add a dependency…</option>
            {projectItems.filter((i) => i.type !== "Epic" && !it.dependsOn.includes(i.id)).map((i) => <option key={i.id} value={i.id}>{i.code} {i.title}</option>)}
          </InlineSelect>
          {backlinks.length > 0 && <p className="text-xs text-muted">Linked from: {backlinks.map((b) => b.code).join(", ")}</p>}
        </section>

        <section className="flex flex-col gap-3">
          <h3 className="text-[13px] font-semibold">Comments <span className="font-normal text-muted">{it.comments.length}</span></h3>
          {it.comments.map((c) => {
            const u = byId(state.users, c.userId);
            return (
              <div key={c.id} className="anim-enter flex gap-2.5 text-sm">
                <Avatar name={u?.name ?? "?"} tone={u?.tone} size={24} />
                <div className="min-w-0 flex-1">
                  <div className="text-xs text-muted"><span className="font-medium text-text">{u?.name}</span> · {formatDateTime(c.at)}</div>
                  <div className="mt-0.5 whitespace-pre-wrap">{c.text}</div>
                </div>
              </div>
            );
          })}
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (comment.trim()) { actions.addComment(it.id, comment.trim()); setComment(""); } }}>
            <Input value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Write a comment" aria-label="Comment" />
            <Button type="submit" disabled={!comment.trim()}>Post</Button>
          </form>
        </section>

        {p.github.connected && !it.github && it.type !== "Epic" && (
          <div className="flex items-center gap-2 rounded-md bg-callout px-3 py-2.5 text-[13px] text-muted">
            <GitBranch size={14} />
            <span className="flex-1">Not in GitHub yet. It will become an issue in {p.github.repo} when it reaches {p.github.exportPhase ?? "a manual export"}.</span>
            {p.github.exportPhase && ITEM_PHASES.indexOf(it.phase) < ITEM_PHASES.indexOf(p.github.exportPhase) && (
              <Button size="sm" onClick={() => set({ phase: p.github.exportPhase as ItemPhase })}>
                Move to {p.github.exportPhase} <ExternalLink size={12} />
              </Button>
            )}
          </div>
        )}
      </div>
    </Drawer>
  );
}
