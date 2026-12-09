"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { Page } from "@/components/shell";
import { TaskModal } from "@/components/task-modal";
import { Avatar, Button, Chip, EmptyState, InlineSelect, Select, StatusTag, Tabs, cx } from "@/components/ui";
import { useStore } from "@/lib/store";
import { formatDate, lateLabel, monthShort, parseISO, toISO, todayISO } from "@/lib/dates";
import { byId, isTaskOverdue } from "@/lib/selectors";
import { TASK_STATUSES, type Task, type TaskStatus } from "@/lib/types";

type View = "table" | "board" | "calendar";
type Filter = "open" | "overdue" | "In progress" | "Done";

export default function TasksPage() {
  const { state } = useStore();
  const today = todayISO();
  const [view, setView] = useState<View>("table");
  const [filter, setFilter] = useState<Filter>("open");
  const [who, setWho] = useState<string>(state.currentUserId);
  const [editing, setEditing] = useState<Task | null>(null);
  const [creating, setCreating] = useState<Partial<Task> | null>(null);

  const scoped = useMemo(
    () => state.tasks.filter((t) => who === "all" || t.assigneeId === who).sort((a, b) => a.due.localeCompare(b.due)),
    [state.tasks, who],
  );
  const counts = {
    open: scoped.filter((t) => t.status !== "Done").length,
    overdue: scoped.filter((t) => isTaskOverdue(t, today)).length,
    "In progress": scoped.filter((t) => t.status === "In progress").length,
    Done: scoped.filter((t) => t.status === "Done").length,
  };
  const shown = scoped.filter((t) =>
    filter === "open" ? t.status !== "Done" : filter === "overdue" ? isTaskOverdue(t, today) : t.status === filter,
  );
  const dueToday = scoped.filter((t) => t.status !== "Done" && t.due === today).length;
  const filterLabel = { open: "Open", overdue: "Overdue", "In progress": "In progress", Done: "Done" }[filter];

  return (
    <Page
      width="wide"
      crumbs={[{ label: "My tasks" }]}
      actions={
        <Button variant="primary" onClick={() => setCreating({})}>
          <Plus size={14} /> New task
        </Button>
      }
    >
      <div>
        <h1 className="text-[32px] font-bold leading-tight tracking-[-0.02em] sm:text-4xl">{who === state.currentUserId ? "My tasks" : "Team tasks"}</h1>
        <p className="mt-2 text-base text-muted">
          {counts.open} open
          {counts.overdue > 0 && <span className="text-tone-red"> · {counts.overdue} overdue</span>} · {dueToday === 0 ? "nothing due today" : `${dueToday} due today`}
        </p>
      </div>

      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-end gap-x-4 gap-y-2 border-b border-line">
          <Tabs<View>
            label="View"
            className="border-b-0"
            value={view}
            onChange={setView}
            tabs={[
              { id: "table", label: "Table" },
              { id: "board", label: "Board" },
              { id: "calendar", label: "Calendar" },
            ]}
          />
          <div className="flex-1" />
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-2">
            <Chip on={filter === "open"} onClick={() => setFilter("open")}>Open {counts.open}</Chip>
            <Chip on={filter === "overdue"} onClick={() => setFilter("overdue")}>Overdue {counts.overdue}</Chip>
            <Chip on={filter === "In progress"} onClick={() => setFilter("In progress")}>In progress {counts["In progress"]}</Chip>
            <Chip on={filter === "Done"} onClick={() => setFilter("Done")}>Done {counts.Done}</Chip>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[13px] text-muted">
          <span>
            Showing {shown.length} of {scoped.length}
          </span>
          <span className="text-faint">·</span>
          <span>Filter: {filterLabel}</span>
          <span className="text-faint">·</span>
          <label className="flex items-center gap-1.5">
            Assigned to
            <Select value={who} onChange={(e) => setWho(e.target.value)} className="h-7 w-auto text-[13px]">
              <option value={state.currentUserId}>Me</option>
              <option value="all">Everyone</option>
              {state.users
                .filter((u) => u.id !== state.currentUserId)
                .map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
            </Select>
          </label>
        </div>
      </div>

      {view === "table" && <TableView tasks={shown} onEdit={setEditing} onAdd={() => setCreating({})} />}
      {view === "board" && <BoardView tasks={shown} onEdit={setEditing} />}
      {view === "calendar" && <CalendarView tasks={shown} onEdit={setEditing} onAdd={(due) => setCreating({ due })} />}

      <TaskModal open={!!editing} task={editing} onClose={() => setEditing(null)} />
      <TaskModal open={!!creating} defaults={{ ...creating, assigneeId: who === "all" ? state.currentUserId : who }} onClose={() => setCreating(null)} />
    </Page>
  );
}

function DueCell({ t }: { t: Task }) {
  const late = isTaskOverdue(t);
  return (
    <span className={cx(late && "text-tone-red")}>
      {formatDate(t.due, { year: false })}
      {late && <span className="ml-1 text-xs text-muted">· {lateLabel(t.due)}</span>}
    </span>
  );
}

function TableView({ tasks, onEdit, onAdd }: { tasks: Task[]; onEdit: (t: Task) => void; onAdd: () => void }) {
  const { state, actions } = useStore();
  if (tasks.length === 0) return <EmptyState title="No tasks match this filter" body="Try another filter, or add a task." action={<Button onClick={onAdd}>New task</Button>} />;
  return (
    <div className="overflow-x-auto">
      <table className="data-table min-w-[760px]">
        <thead>
          <tr>
            <th scope="col" style={{ width: "38%" }}>Task</th>
            <th scope="col" style={{ width: "20%" }}>Project</th>
            <th scope="col" style={{ width: "16%" }}>Assignee</th>
            <th scope="col" style={{ width: "12%" }}>Status</th>
            <th scope="col" style={{ width: "14%" }}>Due</th>
          </tr>
        </thead>
        <tbody>
          {tasks.map((t) => {
            const p = byId(state.projects, t.projectId);
            const u = byId(state.users, t.assigneeId);
            const done = t.status === "Done";
            return (
              <tr key={t.id}>
                <td>
                  <div className="flex items-center gap-2.5">
                    <input
                      type="checkbox"
                      aria-label={`Mark “${t.title}” done`}
                      checked={done}
                      onChange={() => actions.updateTask(t.id, { status: done ? "Pending" : "Done" })}
                      className="size-4 cursor-pointer accent-[var(--accent)]"
                    />
                    <button type="button" onClick={() => onEdit(t)} className={cx("text-left font-medium hover:underline", done && "text-muted line-through")}>
                      {t.title}
                    </button>
                  </div>
                </td>
                <td>{p ? <Link href={`/projects/${p.id}`} className="hover:underline">{p.name}</Link> : <span className="text-muted">—</span>}</td>
                <td>
                  <span className="flex items-center gap-2">
                    <Avatar name={u?.name ?? "?"} tone={u?.tone} size={20} />
                    <span className="truncate">{u?.name.split(" ")[0]}</span>
                  </span>
                </td>
                <td>
                  <InlineSelect aria-label="Status" value={t.status} onChange={(e) => actions.updateTask(t.id, { status: e.target.value as TaskStatus })}>
                    {TASK_STATUSES.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </InlineSelect>
                </td>
                <td>
                  <DueCell t={t} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function BoardView({ tasks, onEdit }: { tasks: Task[]; onEdit: (t: Task) => void }) {
  const { state, actions } = useStore();
  const [over, setOver] = useState<TaskStatus | null>(null);
  return (
    <div className="grid items-start gap-4 md:grid-cols-3">
      {TASK_STATUSES.map((s) => {
        const col = tasks.filter((t) => t.status === s);
        return (
          <section
            key={s}
            aria-label={s}
            onDragOver={(e) => {
              e.preventDefault();
              setOver(s);
            }}
            onDragLeave={() => setOver(null)}
            onDrop={(e) => {
              const id = e.dataTransfer.getData("text/plain");
              if (id) actions.updateTask(id, { status: s });
              setOver(null);
            }}
            className={cx("flex min-h-40 flex-col gap-2 rounded-lg p-1.5 transition-colors", over === s ? "bg-hover" : "")}
          >
            <div className="flex items-center gap-2 px-1 py-1">
              <StatusTag status={s} />
              <span className="text-[13px] text-muted">{col.length}</span>
            </div>
            {col.map((t) => {
              const p = byId(state.projects, t.projectId);
              return (
                <article
                  key={t.id}
                  draggable
                  onDragStart={(e) => e.dataTransfer.setData("text/plain", t.id)}
                  className="flex cursor-grab flex-col gap-1.5 rounded-lg border border-line bg-bg p-3 shadow-card active:cursor-grabbing"
                >
                  <button type="button" onClick={() => onEdit(t)} className="text-left text-sm font-medium hover:underline">
                    {t.title}
                  </button>
                  <div className="text-xs text-muted">{p?.name ?? "No project"}</div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <DueCell t={t} />
                    <InlineSelect aria-label={`Move “${t.title}”`} value={t.status} onChange={(e) => actions.updateTask(t.id, { status: e.target.value as TaskStatus })} className="h-6 text-xs text-muted">
                      {TASK_STATUSES.map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </InlineSelect>
                  </div>
                </article>
              );
            })}
            {col.length === 0 && <div className="rounded-lg border border-dashed border-line p-4 text-center text-[13px] text-muted">No tasks. Drag one here.</div>}
          </section>
        );
      })}
    </div>
  );
}

function CalendarView({ tasks, onEdit, onAdd }: { tasks: Task[]; onEdit: (t: Task) => void; onAdd: (due: string) => void }) {
  const today = todayISO();
  const t0 = parseISO(today);
  const [month, setMonth] = useState({ y: t0.getFullYear(), m: t0.getMonth() });

  // Weeks start on Monday; rows always run top to bottom in date order.
  const first = new Date(month.y, month.m, 1);
  const offset = (first.getDay() + 6) % 7;
  const start = new Date(month.y, month.m, 1 - offset);
  const daysInMonth = new Date(month.y, month.m + 1, 0).getDate();
  const cells = Math.ceil((offset + daysInMonth) / 7) * 7;
  const days = Array.from({ length: cells }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
  const shift = (d: number) => setMonth(({ y, m }) => ({ y: m + d < 0 ? y - 1 : m + d > 11 ? y + 1 : y, m: (m + d + 12) % 12 }));
  const earlier = tasks.filter((t) => t.due < toISO(days[0]!)).length;

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center gap-2">
        <h2 className="flex-1 text-base font-semibold">
          {first.toLocaleDateString("en-GB", { month: "long", year: "numeric" })}
        </h2>
        <Button aria-label="Previous month" onClick={() => shift(-1)}>
          <ChevronLeft size={14} />
        </Button>
        <Button onClick={() => setMonth({ y: t0.getFullYear(), m: t0.getMonth() })}>Today</Button>
        <Button aria-label="Next month" onClick={() => shift(1)}>
          <ChevronRight size={14} />
        </Button>
      </div>
      <div className="overflow-x-auto">
        <div className="grid min-w-[700px] grid-cols-7 border-l border-t border-line">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
            <div key={d} className="border-b border-r border-line px-2 py-1.5 text-xs text-muted">
              {d}
            </div>
          ))}
          {days.map((d) => {
            const iso = toISO(d);
            const inMonth = d.getMonth() === month.m;
            const isToday = iso === today;
            const dayTasks = tasks.filter((t) => t.due === iso);
            return (
              <div key={iso} className={cx("group flex min-h-24 flex-col gap-1 border-b border-r border-line p-1.5", !inMonth && "bg-side/60")}>
                <div className="flex items-center justify-between">
                  <span
                    className={cx(
                      "rounded-full px-1.5 py-px text-xs",
                      isToday ? "bg-fill-red font-semibold text-bg" : inMonth ? "text-muted" : "text-faint",
                    )}
                  >
                    {d.getDate() === 1 ? `${monthShort(d.getMonth())} 1` : d.getDate()}
                  </span>
                  <button
                    type="button"
                    aria-label={`Add task on ${formatDate(iso)}`}
                    onClick={() => onAdd(iso)}
                    className="rounded p-0.5 text-faint opacity-0 hover:bg-hover hover:text-text focus:opacity-100 group-hover:opacity-100"
                  >
                    <Plus size={13} />
                  </button>
                </div>
                {dayTasks.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onEdit(t)}
                    className={cx(
                      "truncate rounded px-1.5 py-0.5 text-left text-xs",
                      t.status === "Done" ? "bg-tone-green-bg text-tone-green line-through" : isTaskOverdue(t) ? "bg-tone-red-bg text-tone-red" : "bg-tone-blue-bg text-tone-blue",
                    )}
                  >
                    {t.title}
                  </button>
                ))}
              </div>
            );
          })}
        </div>
      </div>
      <p className="text-[13px] text-muted">
        Weeks start on Monday. Overdue tasks stay on their due date in red.
        {earlier > 0 && ` ${earlier} more ${earlier === 1 ? "task is" : "tasks are"} due before this view; use ‹ to see ${earlier === 1 ? "it" : "them"}.`}
      </p>
    </div>
  );
}
