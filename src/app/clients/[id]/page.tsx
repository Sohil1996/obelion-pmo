"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Check, ExternalLink, Eye, Mail, Plus, ShieldCheck } from "lucide-react";
import { Page, useShell } from "@/components/shell";
import { Button, EmptyState, Field, Input, PageHeader, ProjectIcon, SectionTitle, Select, StatusTag, Switch, Tag, cx } from "@/components/ui";
import type { Client, PortalShare } from "@/lib/types";
import { useStore } from "@/lib/store";
import { daysBetween, formatDate, todayISO } from "@/lib/dates";
import { byId, healthTone, nextRelease, projectStats } from "@/lib/selectors";

export default function ClientPage() {
  const { id } = useParams<{ id: string }>();
  const { state, actions, toast } = useStore();
  const { newProject } = useShell();
  const client = byId(state.clients, id);
  const [f, setF] = useState(client);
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

      <PortalSetup client={client} />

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

const SHARE: { id: keyof PortalShare; label: string; hint: string }[] = [
  { id: "progress", label: "Project and release progress", hint: "Phases, target dates, items delivered" },
  { id: "uat", label: "UAT sign-off", hint: "Approve a release or send it back with a comment" },
  { id: "requirements", label: "Requirement validation", hint: "Confirm requirements and acceptance criteria" },
  { id: "reports", label: "Reports", hint: "Status reports addressed to the client" },
  { id: "decisions", label: "Decisions", hint: "Current decisions, read-only" },
  { id: "requests", label: "Requests", hint: "Raise requests that land in the backlog" },
];
const ALL_ON: PortalShare = { progress: true, uat: true, requirements: true, reports: true, decisions: true, requests: true };

function PortalSetup({ client }: { client: Client }) {
  const { actions, toast } = useStore();
  const share = client.portal.share ?? ALL_ON;
  const on = client.portal.enabled;
  const invited = !!client.portal.issuedAt;
  const setPortal = (p: Partial<Client["portal"]>) => actions.updateClient(client.id, { portal: { ...client.portal, ...p } }, true);
  const enable = (v: boolean) => {
    if (v && !client.contactEmail) return toast("Add a contact email first: the client signs in with it", { tone: "error" });
    setPortal(v ? { enabled: true, share } : { enabled: false });
    toast(v ? "Portal on · choose what to share, then send the invite" : "Portal off · the client can no longer sign in");
  };
  const steps = [
    { n: 1, title: "Turn on the portal", done: on, body: client.contactEmail ? `${client.contactName || "The contact"} signs in with ${client.contactEmail}.` : "Add a contact email in Details below first." },
    { n: 2, title: "Choose what to share", done: on && Object.values(share).some(Boolean), body: "Only what you tick is visible. You can change it any time." },
    { n: 3, title: "Send the invite", done: invited && on, body: invited && on ? `Sent ${formatDate(client.portal.issuedAt!)}${client.portal.lastSeen ? ` · last signed in ${formatDate(client.portal.lastSeen.slice(0, 10))}` : " · not signed in yet"}.` : "They get a link. Each sign-in emails a one-time code: no password to manage." },
  ];
  return (
    <section className="flex flex-col gap-4">
      <SectionTitle hint="A private view for the client, with their own sign-in" right={<Switch checked={on} onChange={enable} label="Client portal" />}>Client portal</SectionTitle>
      <div className="grid gap-5 lg:grid-cols-[1fr_1.05fr]">
        <div className="flex flex-col gap-4">
          <ol className="flex flex-col gap-3">
            {steps.map((st) => (
              <li key={st.n} className="flex gap-3">
                <span className={cx("flex size-7 shrink-0 items-center justify-center rounded-full text-[13px] font-semibold", st.done ? "bg-fill-green text-white" : "bg-tone-gray-bg text-muted")}>{st.done ? <Check size={14} /> : st.n}</span>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium">{st.title}</div>
                  <p className="text-[13px] text-muted">{st.body}</p>
                  {st.n === 2 && on && (
                    <ul className="mt-2 flex flex-col gap-1 rounded-lg border border-line p-2">
                      {SHARE.map((x) => (
                        <li key={x.id}>
                          <label className="flex cursor-pointer items-start gap-2.5 rounded px-2 py-1.5 hover:bg-hover">
                            <input type="checkbox" checked={share[x.id]} onChange={(e) => setPortal({ share: { ...share, [x.id]: e.target.checked } })} className="mt-0.5 accent-[var(--accent)]" />
                            <span><span className="block text-[13px] font-medium">{x.label}</span><span className="block text-xs text-muted">{x.hint}</span></span>
                          </label>
                        </li>
                      ))}
                    </ul>
                  )}
                  {st.n === 3 && on && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      <Button size="sm" variant={invited ? "secondary" : "primary"} onClick={() => { setPortal({ issuedAt: todayISO() }); toast(`Invite sent to ${client.contactEmail}`, { tone: "success" }); }}><Mail size={13} /> {invited ? "Resend invite" : "Send invite"}</Button>
                      <Link href={`/portal?as=${client.id}`} target="_blank" className="press inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-[13px] text-muted hover:bg-hover hover:text-text"><ExternalLink size={13} /> Open as {client.contactName.split(" ")[0] || "client"}</Link>
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ol>
          <p className="flex items-center gap-1.5 text-xs text-muted"><ShieldCheck size={13} className="text-tone-green" /> Clients never see internal comments, risks, other clients or staff-only fields. What they do is logged in the activity feed with their name.</p>
        </div>
        <PortalPreview client={client} share={share} on={on} />
      </div>
    </section>
  );
}

/** A small, static picture of the portal home so the PM knows what they're turning on. */
function PortalPreview({ client, share, on }: { client: Client; share: PortalShare; on: boolean }) {
  const { state } = useStore();
  const projects = state.projects.filter((p) => p.clientId === client.id);
  const tabs = SHARE.filter((x) => share[x.id]).map((x) => ({ progress: "Progress", uat: "Sign-offs", requirements: "To validate", reports: "Reports", decisions: "Decisions", requests: "Requests" })[x.id]);
  return (
    <figure className={cx("flex flex-col gap-2", !on && "opacity-60")}>
      <figcaption className="flex items-center gap-1.5 text-[13px] font-medium text-muted"><Eye size={14} /> What your client sees</figcaption>
      <div className="overflow-hidden rounded-xl border border-line bg-bg shadow-sm" aria-hidden="true">
        <div className="flex items-center gap-2 border-b border-line bg-side px-3 py-2">
          <span className="size-2.5 rounded-full bg-tone-gray-bg" /><span className="size-2.5 rounded-full bg-tone-gray-bg" /><span className="size-2.5 rounded-full bg-tone-gray-bg" />
          <span className="ml-2 flex-1 truncate rounded bg-bg px-2 py-0.5 text-center text-[11px] text-faint">pmo.obelion.com/portal</span>
        </div>
        <div className="flex flex-col gap-3 p-4">
          <div className="flex items-center justify-between"><span className="text-[11px] font-medium text-tone-orange">Client portal</span><span className="text-[11px] text-muted">{client.contactName || client.name}</span></div>
          <div className="text-base font-bold">Hello, {client.contactName.split(" ")[0] || client.name}</div>
          <div className="flex flex-wrap gap-1">{tabs.length ? tabs.map((t, i) => <span key={t} className={cx("rounded px-2 py-0.5 text-[11px]", i === 0 ? "bg-hover font-medium" : "text-muted")}>{t}</span>) : <span className="text-[11px] text-faint">Nothing shared yet</span>}</div>
          {share.progress && projects.slice(0, 2).map((p) => {
            const r = state.releases.filter((x) => x.projectId === p.id && !["Released", "Post-Release"].includes(x.phase)).sort((a, b) => a.targetDate.localeCompare(b.targetDate))[0];
            return (
              <div key={p.id} className="rounded-lg border border-line p-2.5">
                <div className="flex items-center gap-2 text-[12px] font-medium"><ProjectIcon letter={p.letter} tone={p.tone} size={16} />{p.name}{r && <span className="ml-auto"><StatusTag status={r.phase} /></span>}</div>
                <div className="mt-2 grid grid-cols-7 gap-0.5">{[0, 1, 2, 3, 4, 5, 6].map((i) => { const step = r ? ["Planning", "In Progress", "Testing", "UAT", "Pre-Release", "Released", "Post-Release"].indexOf(r.phase) : -1; return <span key={i} className={cx("h-1 rounded-full", i < step ? "bg-fill-green" : i === step ? "bg-accent" : "bg-tone-gray-bg")} />; })}</div>
              </div>
            );
          })}
          {share.uat && <div className="flex items-center gap-2 rounded-lg bg-side px-2.5 py-2 text-[11px]"><span className="flex-1">Approve UAT for a release</span><span className="rounded bg-accent px-1.5 py-0.5 font-medium text-on-accent">Approve</span><span className="rounded border border-line px-1.5 py-0.5">Request changes</span></div>}
          {share.requirements && <div className="flex items-center gap-2 rounded-lg bg-side px-2.5 py-2 text-[11px]"><span className="flex-1">Validate requirements and criteria</span><span className="rounded bg-accent px-1.5 py-0.5 font-medium text-on-accent">Validate</span></div>}
        </div>
      </div>
    </figure>
  );
}
