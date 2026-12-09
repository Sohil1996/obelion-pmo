"use client";

import Link from "next/link";
import { useState } from "react";
import { Plus } from "lucide-react";
import { Page } from "@/components/shell";
import { Button, Field, Input, Modal, ProjectIcon } from "@/components/ui";
import { useStore } from "@/lib/store";
import type { Client } from "@/lib/types";

export default function ClientsPage() {
  const { state, actions } = useStore();
  const [open, setOpen] = useState(false);
  const blank: Omit<Client, "id"> = { name: "", contactName: "", contactEmail: "", industry: "" };
  const [f, setF] = useState(blank);

  return (
    <Page
      crumbs={[{ label: "Clients" }]}
      actions={
        <Button variant="primary" onClick={() => { setF(blank); setOpen(true); }}>
          <Plus size={14} /> New client
        </Button>
      }
    >
      <div>
        <h1 className="text-[32px] font-bold leading-tight tracking-[-0.02em] sm:text-4xl">Clients</h1>
        <p className="mt-2 text-base text-muted">{state.clients.length} clients · {state.projects.length} projects</p>
      </div>
      <div className="overflow-x-auto">
        <table className="data-table min-w-[720px]">
          <thead>
            <tr>
              <th scope="col" style={{ width: "26%" }}>Client</th>
              <th scope="col" style={{ width: "16%" }}>Industry</th>
              <th scope="col" style={{ width: "26%" }}>Contact</th>
              <th scope="col" style={{ width: "32%" }}>Projects</th>
            </tr>
          </thead>
          <tbody>
            {state.clients.map((c) => {
              const projects = state.projects.filter((p) => p.clientId === c.id);
              return (
                <tr key={c.id}>
                  <td>
                    <Link href={`/clients/${c.id}`} className="font-medium hover:underline">{c.name}</Link>
                  </td>
                  <td className="text-muted">{c.industry || "—"}</td>
                  <td>
                    {c.contactName ? (
                      <>
                        <div>{c.contactName}</div>
                        {c.contactEmail && <a href={`mailto:${c.contactEmail}`} className="text-xs text-link hover:underline">{c.contactEmail}</a>}
                      </>
                    ) : (
                      <Link href={`/clients/${c.id}`} className="text-[13px] text-muted hover:text-text hover:underline">Add a contact</Link>
                    )}
                  </td>
                  <td>
                    {projects.length === 0 ? (
                      <span className="text-[13px] text-muted">No projects yet</span>
                    ) : (
                      <div className="flex flex-wrap gap-x-3 gap-y-1">
                        {projects.map((p) => (
                          <Link key={p.id} href={`/projects/${p.id}`} className="inline-flex items-center gap-1.5 hover:underline">
                            <ProjectIcon letter={p.letter} tone={p.tone} size={16} />
                            {p.name}
                          </Link>
                        ))}
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="New client"
        footer={
          <>
            <Button onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="primary" disabled={!f.name.trim()} onClick={() => { actions.addClient({ ...f, name: f.name.trim() }); setOpen(false); }}>
              Add client
            </Button>
          </>
        }
      >
        <Field label="Organisation name">{(id) => <Input id={id} autoFocus value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="e.g. Ministry of Health" />}</Field>
        <Field label="Industry">{(id) => <Input id={id} value={f.industry} onChange={(e) => setF({ ...f, industry: e.target.value })} placeholder="e.g. Government" />}</Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Contact name">{(id) => <Input id={id} value={f.contactName} onChange={(e) => setF({ ...f, contactName: e.target.value })} placeholder="Full name" />}</Field>
          <Field label="Contact email">{(id) => <Input id={id} type="email" value={f.contactEmail} onChange={(e) => setF({ ...f, contactEmail: e.target.value })} placeholder="name@company.com" />}</Field>
        </div>
      </Modal>
    </Page>
  );
}
