"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Copy, Plus, ShieldCheck } from "lucide-react";
import { Page, useShell } from "@/components/shell";
import { Button, EmptyState, Field, Input, PageHeader, ProjectIcon, SectionTitle, Select, StatusTag, Switch, Tag } from "@/components/ui";
import { useStore } from "@/lib/store";
import { daysBetween, formatDate, todayISO } from "@/lib/dates";
import { byId, healthTone, nextRelease, projectStats } from "@/lib/selectors";

export default function ClientPage() {
  const { id } = useParams<{ id: string }>();
  const { state, actions, toast } = useStore();
  const { newProject } = useShell();
  const client = byId(state.clients, id);
  const [f, setF] = useState(client);
  const [passcode, setPasscode] = useState<string | null>(null);
  useEffect(() => {
    setF(client);
  }, [client]);

  if (!client || !f) {
    return (
      <Page crumbs={[{ label: "Clients", href: "/clients" }, { label: "Not found" }]}>
        <EmptyState title="Client not found" action={<Link href="/clients" className="text-link hover:underline">All clients</Link>} />
      </Page>
    );
  }
  const projects = state.projects.filter((p) => p.clientId === client.id);
  const dirty = JSON.stringify({ ...f, portal: 0 }) !== JSON.stringify({ ...client, portal: 0 });
  const today = todayISO();

  const togglePortal = (on: boolean) => {
    if (on && !client.contactEmail) return toast("Add a contact email first: the portal login is sent to it", { tone: "error" });
    if (on) {
      const code = Math.random().toString(36).slice(2, 8).toUpperCase();
      setPasscode(code);
      actions.updateClient(client.id, { portal: { enabled: true, issuedAt: today } }, true);
      toast("Portal on · copy the passcode now, it's shown once");
    } else {
      setPasscode(null);
      actions.updateClient(client.id, { portal: { enabled: false, issuedAt: null } }, true);
      toast("Portal off");
    }
  };

  return (
    <Page crumbs={[{ label: "Clients", href: "/clients" }, { label: client.name }]}>
      <PageHeader title={client.name} lead={`${client.industry || "No industry set"} · ${projects.length} ${projects.length === 1 ? "engagement" : "engagements"}`} actions={<Button onClick={newProject}><Plus size={14} /> New project</Button>} />

      <section className="flex flex-col gap-3">
        <SectionTitle>Engagements</SectionTitle>
        {projects.length === 0 ? (
          <EmptyState title="No projects for this client yet" body="Start one with New project and pick this client in the first step." action={<Button variant="primary" onClick={newProject}>New project</Button>} />
        ) : (
          <ul className="stagger grid grid-cols-1 gap-3 sm:grid-cols-2">
            {projects.map((p) => {
              const st = projectStats(state, p.id);
              const rel = nextRelease(state, p.id);
              return (
                <li key={p.id}>
                  <Link href={`/projects/${p.id}`} className="lift flex flex-col gap-2.5 rounded-lg border border-line p-4 hover:border-faint">
                    <span className="flex items-center gap-2.5">
                      <ProjectIcon letter={p.letter} tone={p.tone} size={24} />
                      <span className="flex-1 font-medium">{p.name}</span>
                      <StatusTag status={p.status} />
                    </span>
                    <span className="flex flex-wrap gap-1.5">
                      <Tag tone={healthTone(st.health)}>Health {st.health}%</Tag>
                      {st.oldestGate && <Tag tone="purple">Oldest gate {daysBetween(st.oldestGate.gate!.requestedAt, today)}d</Tag>}
                      {st.overdue.length > 0 && <Tag tone="orange">{st.overdue.length} overdue</Tag>}
                      {st.blocked.length > 0 && <Tag tone="red">{st.blocked.length} blocked</Tag>}
                    </span>
                    <span className="text-xs text-muted">{rel ? `v${rel.version} ${rel.phase} · due ${formatDate(rel.targetDate)}` : "No release planned"}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <SectionTitle hint="Read-only progress for the client" right={<Switch checked={client.portal.enabled} onChange={togglePortal} label="Client portal" />}>Client portal</SectionTitle>
        {client.portal.enabled ? (
          <div className="flex flex-col gap-2 text-[13px]">
            <p className="flex items-center gap-1.5 text-muted"><ShieldCheck size={14} className="text-tone-green" /> On since {formatDate(client.portal.issuedAt!)}. {client.contactName} signs in with {client.contactEmail} and a passcode.</p>
            {passcode && (
              <div className="anim-enter flex items-center gap-3 rounded-lg border border-tone-yellow-bg bg-tone-yellow-bg/40 px-4 py-3">
                <span className="text-muted">Passcode, shown once:</span>
                <code className="text-base font-semibold tracking-widest">{passcode}</code>
                <Button size="sm" onClick={() => { navigator.clipboard?.writeText(passcode); toast("Copied"); }}><Copy size={13} /> Copy</Button>
              </div>
            )}
            <button type="button" className="self-start text-link hover:underline" onClick={() => { togglePortal(false); window.setTimeout(() => togglePortal(true), 0); }}>Issue a new passcode</button>
          </div>
        ) : (
          <p className="text-[13px] text-muted">{client.contactEmail ? "Off. Turn it on to give the client a read-only view of progress and releases." : "Needs a contact email first: the client signs in with it."}</p>
        )}
      </section>

      <section className="flex max-w-2xl flex-col gap-4">
        <SectionTitle>Details</SectionTitle>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Name">{(i) => <Input id={i} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />}</Field>
          <Field label="Industry">{(i) => <Input id={i} value={f.industry} onChange={(e) => setF({ ...f, industry: e.target.value })} />}</Field>
          <Field label="Contact name">{(i) => <Input id={i} value={f.contactName} onChange={(e) => setF({ ...f, contactName: e.target.value })} placeholder="Full name" />}</Field>
          <Field label="Contact email">{(i) => <Input id={i} type="email" value={f.contactEmail} onChange={(e) => setF({ ...f, contactEmail: e.target.value })} placeholder="name@company.com" />}</Field>
          <Field label="Account manager">{(i) => <Select id={i} value={f.accountManagerId ?? ""} onChange={(e) => setF({ ...f, accountManagerId: e.target.value || null })}><option value="">Unassigned</option>{state.users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</Select>}</Field>
        </div>
        <div className="flex gap-2">
          <Button variant="primary" disabled={!dirty} onClick={() => actions.updateClient(client.id, { name: f.name, industry: f.industry, contactName: f.contactName, contactEmail: f.contactEmail, accountManagerId: f.accountManagerId })}>Save changes</Button>
          <Button disabled={!dirty} onClick={() => setF(client)}>Discard</Button>
        </div>
      </section>
    </Page>
  );
}
