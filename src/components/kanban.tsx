"use client";

import { useState, type ReactNode } from "react";
import { GitBranch, Link2, MessageSquare } from "lucide-react";
import { useStore } from "@/lib/store";
import { byId, isItemOverdue } from "@/lib/selectors";
import type { BacklogItem } from "@/lib/types";
import { Avatar, ProjectIcon, StatusTag, Tag, cx } from "./ui";

export interface Lane {
  id: string;
  label: ReactNode;
  items: BacklogItem[];
  tone?: "red";
}

/** Drag cards between lanes; dropping calls onMove with the lane id. */
export function Kanban({ lanes, onMove, onOpen, showProject }: { lanes: Lane[]; onMove: (itemId: string, laneId: string) => void; onOpen: (id: string) => void; showProject?: boolean }) {
  const { state } = useStore();
  const [over, setOver] = useState<string | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);

  return (
    <div className="-mx-1 overflow-x-auto pb-2">
      <div className="flex min-w-max items-start gap-3 px-1">
        {lanes.map((lane) => (
          <section
            key={lane.id}
            aria-label={typeof lane.label === "string" ? lane.label : lane.id}
            onDragOver={(e) => {
              e.preventDefault();
              setOver(lane.id);
            }}
            onDragLeave={(e) => {
              if (!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node)) setOver(null);
            }}
            onDrop={(e) => {
              const id = e.dataTransfer.getData("text/plain");
              if (id) onMove(id, lane.id);
              setOver(null);
              setDragging(null);
            }}
            className={cx("flex w-[264px] shrink-0 flex-col gap-1.5 rounded-lg p-1 transition-colors duration-150", over === lane.id && "bg-hover")}
          >
            <div className="flex items-center gap-2 px-1 py-1">
              <div className="min-w-0 flex-1 truncate text-[13px] font-medium text-muted">{lane.label}</div>
              <span className="text-xs tabular-nums text-muted">{lane.items.length}</span>
            </div>
            {lane.items.map((it) => {
              const p = byId(state.projects, it.projectId);
              const owner = byId(state.users, it.ownerId);
              const late = isItemOverdue(state, it);
              const rel = byId(state.releases, it.releaseId);
              return (
                <article
                  key={it.id}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData("text/plain", it.id);
                    e.dataTransfer.effectAllowed = "move";
                    setDragging(it.id);
                  }}
                  onDragEnd={() => setDragging(null)}
                  onClick={() => onOpen(it.id)}
                  onKeyDown={(e) => e.key === "Enter" && onOpen(it.id)}
                  tabIndex={0}
                  className={cx(
                    "group flex cursor-pointer flex-col gap-2 rounded-md border border-line bg-bg p-2.5 text-left shadow-[0_1px_2px_rgba(15,15,15,0.04)] transition-colors hover:bg-side active:cursor-grabbing",
                    dragging === it.id && "rotate-[1.5deg] opacity-60",
                    it.status === "Blocked" && "border-l-2 border-l-fill-red",
                  )}
                >
                  <div className="text-sm font-medium leading-snug">{it.title}</div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <StatusTag status={it.type} className="h-5 px-1.5 text-[11px]" />
                    {it.priority === "Critical" || it.priority === "High" ? <StatusTag status={it.priority} className="h-5 px-1.5 text-[11px]" /> : null}
                    {it.status === "Blocked" && <Tag tone="red" className="h-5 px-1.5 text-[11px]">Blocked</Tag>}
                    {late && <Tag tone="orange" className="h-5 px-1.5 text-[11px]">Overdue</Tag>}
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted">
                    {showProject && p && <ProjectIcon letter={p.letter} tone={p.tone} size={16} />}
                    <span className="tabular-nums">{it.code}</span>
                    {rel && <span>· v{rel.version}</span>}
                    <span className="flex-1" />
                    {it.github && <span className="flex items-center gap-0.5" title={`GitHub #${it.github.number}`}><GitBranch size={11} />{it.github.number}</span>}
                    {it.dependsOn.length > 0 && <Link2 size={11} aria-label="Has dependencies" />}
                    {it.comments.length > 0 && <span className="flex items-center gap-0.5"><MessageSquare size={11} />{it.comments.length}</span>}
                    {owner && <Avatar name={owner.name} tone={owner.tone} size={18} />}
                  </div>
                </article>
              );
            })}
            {lane.items.length === 0 && <div className="rounded-lg border border-dashed border-line px-3 py-6 text-center text-xs text-faint">Drop items here</div>}
          </section>
        ))}
      </div>
    </div>
  );
}
