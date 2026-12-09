"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Page } from "@/components/shell";
import { Button, EmptyState, Field, Input, ProjectIcon, SectionTitle, StatusTag } from "@/components/ui";
import { useStore } from "@/lib/store";
import { formatDate } from "@/lib/dates";
import { byId, nextRelease, projectStats } from "@/lib/selectors";

export default function ClientPage() {
  const { id } = useParams<{ id: string }>();
  const { state, actions } = useStore();
  const client = byId(state.clients, id);
  const [f, setF] = useState(client);
  useEffect(() => setF(client), [client]);

  if (!client || !f) {
    return (
      <Page crumbs={[{ label: "Clients", href: "/clients" }, { label: "Not found" }]}>
        <EmptyState title="Client not found" action={<Link href="/clients" className="text-link hover:underline">All clients</Link>} />
      </Page>
    );
  }
  const projects = state.projects.filter((p) => p.clientId === client.id);
  const dirty = JSON.stringify(f) !== JSON.stringify(client);

  return (
    <Page crumbs={[{ label: "Clients", href: "/clients" }, { label: client.name }]}>
      <div>
        <h1 className="text-[32px] font-bold leading-tight tracking-[-0.02em] sm:text-4xl">{client.name}</h1>
        <p className="mt-2 text-base text-muted">
          {client.industry || "No industry set"} · {projects.length} {projects.length === 1 ? "project" : "projects"}
        </p>
      </div>

      <section className="flex flex-col gap-3">
        <SectionTitle>Projects</SectionTitle>
        {projects.length === 0 ? (
          <EmptyState title="No projects for this client yet" body="Projects are linked to a client from the project's Settings tab." />
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {projects.map((p) => {
              const st = projectStats(state, p.id);
              const rel = nextRelease(state, p.id);
              return (
                <li key={p.id}>
                  <Link href={`/projects/${p.id}`} className="flex flex-col gap-2 rounded-lg border border-line p-4 hover:bg-hover">
                    <span className="flex items-center gap-2.5">
                      <ProjectIcon letter={p.letter} tone={p.tone} size={22} />
                      <span className="flex-1 font-medium">{p.name}</span>
                      <StatusTag status={p.status} />
                    </span>
                    <span className="text-[13px] text-muted">
                      {st.done} of {st.total} items done · {st.overdue.length} overdue
                      {rel && ` · v${rel.version} due ${formatDate(rel.targetDate)}`}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="flex max-w-2xl flex-col gap-4">
        <SectionTitle>Details</SectionTitle>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name">{(i) => <Input id={i} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />}</Field>
          <Field label="Industry">{(i) => <Input id={i} value={f.industry} onChange={(e) => setF({ ...f, industry: e.target.value })} />}</Field>
          <Field label="Contact name">{(i) => <Input id={i} value={f.contactName} onChange={(e) => setF({ ...f, contactName: e.target.value })} placeholder="Full name" />}</Field>
          <Field label="Contact email">{(i) => <Input id={i} type="email" value={f.contactEmail} onChange={(e) => setF({ ...f, contactEmail: e.target.value })} placeholder="name@company.com" />}</Field>
        </div>
        <div className="flex gap-2">
          <Button variant="primary" disabled={!dirty} onClick={() => actions.updateClient(client.id, f)}>Save changes</Button>
          <Button disabled={!dirty} onClick={() => setF(client)}>Discard</Button>
        </div>
      </section>
    </Page>
  );
}
