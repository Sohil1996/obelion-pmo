"use client";

import Link from "next/link";
import { useState } from "react";
import { Plus, UserPlus } from "lucide-react";
import { Page } from "@/components/shell";
import { Avatar, Button, Chip, Field, InlineSelect, Input, Modal, PageHeader, ProjectIcon, Select, Switch, Tag, cx } from "@/components/ui";
import { useMe, useStore } from "@/lib/store";
import { workload } from "@/lib/selectors";
import { SYSTEM_ROLES, type SystemRole } from "@/lib/types";

const ROLE_HELP: Record<SystemRole, string> = {
  Owner: "Everything, including billing and deleting the workspace",
  Admin: "Manages members, integrations and workspace settings",
  "Account manager": "Manages assigned clients; creates projects and assigns PMs",
  "Project manager": "Runs assigned projects: backlog, releases, KPIs, people",
  Member: "Works on assigned projects and tasks",
};

export default function TeamPage() {
  const { state, actions } = useStore();
  const me = useMe();
  const canManage = me.role === "Owner" || me.role === "Admin";
  const [dept, setDept] = useState("all");
  const [invite, setInvite] = useState(false);
  const [f, setF] = useState({ name: "", email: "", role: "Member" as SystemRole, title: "", department: "" });
  const depts = Array.from(new Set(state.users.map((u) => u.department)));
  const people = state.users.filter((u) => dept === "all" || u.department === dept);
  const max = Math.max(8, ...state.users.map((u) => workload(state, u.id).load));

  return (
    <Page crumbs={[{ label: "Team" }]} width="wide" skeleton="table" actions={canManage ? <Button variant="primary" onClick={() => setInvite(true)}><UserPlus size={14} /> Invite</Button> : undefined}>
      <PageHeader title="Team" lead={`${state.users.filter((u) => u.active).length} people · who is doing what, across every project`} />
      <div className="flex flex-wrap gap-1.5">
        <Chip on={dept === "all"} onClick={() => setDept("all")}>Everyone {state.users.length}</Chip>
        {depts.map((d) => <Chip key={d} on={dept === d} onClick={() => setDept(d)}>{d} {state.users.filter((u) => u.department === d).length}</Chip>)}
      </div>

      <ul className="stagger flex flex-col gap-2">
        {people.map((u) => {
          const w = workload(state, u.id);
          const heavy = w.load > 8;
          return (
            <li key={u.id} className={cx("flex flex-wrap items-center gap-x-5 gap-y-3 rounded-lg border border-line px-4 py-3.5", !u.active && "opacity-60")}>
              <div className="flex min-w-[220px] flex-1 items-center gap-3">
                <Avatar name={u.name} tone={u.tone} size={36} />
                <div className="min-w-0">
                  <div className="text-sm font-medium">{u.name}{u.id === me.id && <span className="ml-1.5 text-xs text-muted">(you)</span>}</div>
                  <div className="truncate text-xs text-muted">{u.title} · {u.department} · {u.email}</div>
                </div>
              </div>
              <div className="w-48">
                <div className="mb-1 flex justify-between text-xs text-muted">
                  <span className="tabular-nums">{w.items.length} items · {w.tasks.length} tasks</span>
                  {heavy && <Tag tone="red" className="h-5 px-1.5 text-[11px]">Heavy</Tag>}
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-tone-gray-bg">
                  <div className={cx("anim-grow h-full rounded-full", heavy ? "bg-fill-red" : w.load > 5 ? "bg-fill-orange" : "bg-fill-green")} style={{ width: `${Math.max(3, (w.load / max) * 100)}%` }} />
                </div>
                {w.overdue > 0 && <div className="mt-1 text-xs text-tone-red">{w.overdue} overdue</div>}
              </div>
              <div className="flex w-56 flex-wrap gap-1">
                {w.roles.length === 0 ? <span className="text-xs text-faint">No gate roles</span> : w.roles.slice(0, 4).map(({ project, role }) => (
                  <Link key={project.id + role} href={`/projects/${project.id}?tab=people`} title={`${role} on ${project.name}`} className="inline-flex items-center gap-1 rounded border border-line px-1.5 py-0.5 text-[11px] text-muted hover:bg-hover">
                    <ProjectIcon letter={project.letter} tone={project.tone} size={12} />{role.replace(" Lead", "").replace("Product ", "P")}
                  </Link>
                ))}
                {w.roles.length > 4 && <span className="text-[11px] text-muted">+{w.roles.length - 4}</span>}
              </div>
              <div className="flex items-center gap-3">
                {canManage && u.id !== me.id ? (
                  <InlineSelect aria-label={`System role of ${u.name}`} value={u.role} onChange={(e) => actions.updateUser(u.id, { role: e.target.value as SystemRole })} title={ROLE_HELP[u.role]} className="text-[13px]">
                    {SYSTEM_ROLES.map((r) => <option key={r}>{r}</option>)}
                  </InlineSelect>
                ) : (
                  <Tag tone="purple" title={ROLE_HELP[u.role]}>{u.role}</Tag>
                )}
                {canManage && u.id !== me.id && <Switch checked={u.active} onChange={(v) => actions.updateUser(u.id, { active: v })} label={`${u.name} active`} />}
              </div>
            </li>
          );
        })}
      </ul>

      <section className="rounded-lg bg-callout px-4 py-3.5 text-[13px] leading-relaxed text-muted">
        <strong className="font-medium text-text">Two kinds of role.</strong> A system role (above) decides what someone can do anywhere in the workspace. A gate role (Product Owner, Tech Lead…) decides what they sign off on one project, and is set in that project&apos;s People tab.
      </section>

      <Modal
        open={invite}
        onClose={() => setInvite(false)}
        title="Invite a teammate"
        footer={<><Button onClick={() => setInvite(false)}>Cancel</Button><Button variant="primary" disabled={!f.name.trim() || !/\S+@\S+\.\S+/.test(f.email)} onClick={() => { actions.addUser({ ...f, title: f.title || f.role, department: f.department || "Delivery" }); setInvite(false); setF({ name: "", email: "", role: "Member", title: "", department: "" }); }}><Plus size={14} /> Send invite</Button></>}
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Full name">{(id) => <Input id={id} autoFocus value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />}</Field>
          <Field label="Work email">{(id) => <Input id={id} type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />}</Field>
          <Field label="Job title" optional>{(id) => <Input id={id} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />}</Field>
          <Field label="Department" optional>{(id) => <Input id={id} value={f.department} onChange={(e) => setF({ ...f, department: e.target.value })} />}</Field>
        </div>
        <Field label="System role" hint={ROLE_HELP[f.role]}>{(id) => <Select id={id} value={f.role} onChange={(e) => setF({ ...f, role: e.target.value as SystemRole })}>{SYSTEM_ROLES.filter((r) => r !== "Owner").map((r) => <option key={r}>{r}</option>)}</Select>}</Field>
      </Modal>
    </Page>
  );
}
