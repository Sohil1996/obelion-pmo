"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { ArrowLeft, Check, CheckCircle2, ClipboardCheck, FileText, Gavel, ListChecks, LogOut, MessageSquarePlus, Rocket, ShieldCheck, X } from "lucide-react";
import { useStore } from "@/lib/store";
import type { SentReport } from "@/lib/report-types";
import { SentReportView } from "@/components/reports/sent-view";
import { formatDate } from "@/lib/dates";
import { byId, clientProjectIds, isItemDone, isShipped, isValidated } from "@/lib/selectors";
import { RELEASE_PHASES, type BacklogItem, type Client } from "@/lib/types";
import { Button, Field, Input, Logo, ProjectIcon, StatusTag, Tabs, Tag, Textarea, cx } from "@/components/ui";

export default function PortalPage() {
  return (
    <Suspense fallback={null}>
      <Portal />
    </Suspense>
  );
}

/**
 * The client's own view. Default visibility is nothing: a client sees only the projects
 * they're assigned to, and only what the team published to them.
 */
function Portal() {
  const { fullState, session, actions } = useStore();
  const search = useSearchParams();
  const router = useRouter();
  const previewId = search.get("as");
  const me = fullState.users.find((u) => u.id === session);
  const isClient = me?.role === "Client";
  // Staff preview shows exactly what the client's users see.
  const client = byId(fullState.clients, isClient ? me?.clientId : previewId);
  const viewer = isClient ? me : fullState.users.find((u) => u.role === "Client" && u.active && u.clientId === client?.id);
  const pids = useMemo(() => (viewer ? clientProjectIds(fullState, viewer.id) : new Set<string>()), [fullState, viewer]);
  useEffect(() => {
    if (client && isClient) actions.portalSeen(client.id);
  }, [client?.id, isClient]); // eslint-disable-line react-hooks/exhaustive-deps
  const signOut = () => {
    if (isClient) {
      actions.signOut();
      router.replace("/login");
    } else router.replace(`/clients/${client?.id ?? ""}`);
  };
  if (!session) return null;
  if (!client) return <NoAccess title="This client account doesn't exist" body="Check the link, or go back to Clients." />;
  if (!client.portal.enabled) return <NoAccess title="The portal is switched off for this account" body="Your project team can switch it back on." onSignOut={isClient ? signOut : undefined} />;
  return <PortalHome client={client} viewerName={viewer?.name ?? client.contactName ?? client.name} viewerId={viewer?.id ?? null} projectIds={pids} onSignOut={signOut} preview={!isClient} />;
}

function NoAccess({ title, body, onSignOut }: { title: string; body: string; onSignOut?: () => void }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-side px-6 text-center">
      <Logo height={28} />
      <h1 className="text-xl font-semibold">{title}</h1>
      <p className="max-w-sm text-sm text-muted">{body}</p>
      {onSignOut && <Button onClick={onSignOut}><LogOut size={13} /> Sign out</Button>}
    </div>
  );
}

/* ── Signed in ──────────────────────────────────────────────────── */

type Section = "overview" | "approvals" | "validate" | "reports" | "requests" | "history";

function PortalHome({ client, viewerName, viewerId, projectIds, onSignOut, preview }: { client: Client; viewerName: string; viewerId: string | null; projectIds: Set<string>; onSignOut: () => void; preview: boolean }) {
  const { fullState: state } = useStore();
  const share = client.portal.share ?? { progress: true, uat: true, requirements: true, reports: true, decisions: false, requests: true };
  const projects = state.projects.filter((p) => projectIds.has(p.id));
  const pids = projectIds;
  // The release gate is the client's one approval, so a release waiting for it is always shown.
  const uat = state.releases.filter((r) => pids.has(r.projectId) && r.phase === "UAT");
  const toValidate = state.items.filter((i) => pids.has(i.projectId) && i.type !== "Epic" && !isShipped(byId(state.releases, i.releaseId)) && (!i.reqValidation?.client || (i.acceptance.length > 0 && !i.acValidation?.client)) && i.description);
  // Only reports sent to a client audience, about this client's assigned projects.
  const reports = state.sentReports
    .filter((r) => r.audience === "Client" && !r.correctedBy && (r.frozen ? r.frozen.projects.length > 0 && r.frozen.projects.every((p) => pids.has(p.id)) : r.scope.kind === "project" && pids.has(r.scope.id)))
    .sort((a, b) => b.sentAt.localeCompare(a.sentAt));
  const waiting = uat.filter((r) => !r.evidence["uat-signoff"]).length;

  const sections = ([
    ["overview", "Progress", share.progress, 0],
    ["approvals", "Release approval", share.uat, waiting],
    ["validate", "To validate", share.requirements, toValidate.length],
    ["reports", "Reports", share.reports, 0],
    ["requests", "Requests", share.requests, 0],
    ["history", "Your history", true, 0],
  ] as const).filter((s) => s[2]);
  const [sec, setSec] = useState<Section>(waiting && share.uat ? "approvals" : sections[0]?.[0] ?? "overview");

  return (
    <div className="min-h-dvh bg-bg">
      {preview && <div className="bg-tone-orange-bg px-4 py-1.5 text-center text-[13px] text-tone-orange">Preview · this is exactly what {viewerName} sees. Nothing you do here is sent.</div>}
      <header className="sticky top-0 z-10 border-b border-line bg-bg/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-5xl items-center gap-3 px-5">
          <Logo height={24} />
          <span className="hidden rounded-full bg-tone-orange-bg px-2 py-0.5 text-xs font-medium text-tone-orange sm:inline">Client portal</span>
          <span className="flex-1" />
          <span className="hidden text-right text-[13px] leading-tight sm:block"><span className="block font-medium">{viewerName}</span><span className="text-xs text-muted">{client.name}</span></span>
          <Button size="sm" onClick={onSignOut}>{preview ? <><ArrowLeft size={13} /> Back</> : <><LogOut size={13} /> Sign out</>}</Button>
        </div>
      </header>
      <main className="mx-auto flex max-w-5xl flex-col gap-6 px-5 pb-24 pt-8">
        <div>
          <h1 className="text-[28px] font-bold tracking-tight">Hello, {viewerName.split(" ")[0]}</h1>
          <p className="mt-1 text-[15px] text-muted">{projects.length} {projects.length === 1 ? "project" : "projects"} with {state.workspace.name}{waiting ? ` · ${waiting} release${waiting === 1 ? "" : "s"} waiting for your approval` : ""}{toValidate.length ? ` · ${toValidate.length} requirement${toValidate.length === 1 ? "" : "s"} to validate` : ""}</p>
        </div>
        {projects.length === 0 ? (
          <Empty icon={<ShieldCheck size={22} />} title="No projects shared with you yet" body="Your project team will add you to your projects. You'll see them here as soon as they do." />
        ) : (
          <>
            <div className="no-scrollbar overflow-x-auto">
              <Tabs label="Portal sections" value={sec} onChange={(v) => setSec(v)} tabs={sections.map(([id, label, , n]) => ({ id: id as Section, label, count: n || undefined }))} />
            </div>
            <div key={sec} className="anim-enter">
              {sec === "overview" && <Overview projectIds={projects.map((p) => p.id)} onGo={setSec} />}
              {sec === "approvals" && <SignOffs client={client} releases={uat} viewerName={viewerName} viewerId={viewerId} preview={preview} />}
              {sec === "validate" && <Validate client={client} items={toValidate} viewerName={viewerName} preview={preview} />}
              {sec === "reports" && <Reports reports={reports} />}
              {sec === "requests" && <Requests client={client} projectIds={projects.map((p) => p.id)} viewerName={viewerName} preview={preview} />}
              {sec === "history" && <History projectIds={pids} viewerId={viewerId} viewerName={viewerName} />}
            </div>
          </>
        )}
        <p className="flex items-center gap-1.5 text-xs text-faint"><ShieldCheck size={13} /> You see only what your project team published to you. Internal risks, costs and team details are never shown here.</p>
      </main>
    </div>
  );
}

function Overview({ projectIds, onGo }: { projectIds: string[]; onGo: (s: Section) => void }) {
  const { fullState: state } = useStore();
  return (
    <div className="flex flex-col gap-4">
      {projectIds.map((pid) => {
        const p = byId(state.projects, pid)!;
        // Published only: drafts and internal releases stay hidden.
        const rels = state.releases.filter((r) => r.projectId === pid && (r.published || r.phase === "UAT") && r.phase !== "Post-Release").sort((a, b) => a.targetDate.localeCompare(b.targetDate));
        const ms = state.milestones.filter((m) => m.projectId === pid && m.published).sort((a, b) => a.date.localeCompare(b.date));
        return (
          <section key={pid} className="rounded-xl border border-line p-5">
            <div className="flex items-center gap-3">
              <ProjectIcon letter={p.letter} tone={p.tone} size={28} />
              <div className="min-w-0 flex-1">
                <h2 className="text-base font-semibold">{p.name}</h2>
                <p className="truncate text-[13px] text-muted">{p.description}</p>
              </div>
            </div>
            {ms.length > 0 && (
              <ol className="mt-4 flex flex-wrap gap-2" aria-label="Milestones">
                {ms.map((m) => (
                  <li key={m.id} className={cx("flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[13px]", m.done ? "border-transparent bg-tone-green-bg text-tone-green" : "border-line")}>
                    {m.done ? <CheckCircle2 size={13} /> : <span className="size-2 rounded-full bg-faint" />}
                    {m.title} <span className="text-xs text-muted">· {formatDate(m.done ? m.doneAt ?? m.date : m.date)}</span>
                  </li>
                ))}
              </ol>
            )}
            <ul className="mt-4 flex flex-col gap-4">
              {rels.length === 0 && <li className="text-[13px] text-muted">Nothing published yet.</li>}
              {rels.map((r) => {
                const items = state.items.filter((i) => i.releaseId === r.id && i.type !== "Epic");
                const done = items.filter((i) => isItemDone(state, i) || i.phase === "Ready for UAT").length;
                const step = RELEASE_PHASES.indexOf(r.phase);
                return (
                  <li key={r.id} className="flex flex-col gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <Rocket size={14} className="text-muted" />
                      <span className="font-medium">v{r.version} {r.name}</span>
                      <StatusTag status={r.phase} />
                      <span className="flex-1" />
                      <span className="text-[13px] text-muted">Target {formatDate(r.targetDate)}</span>
                      {r.phase === "UAT" && !r.evidence["uat-signoff"] && <button type="button" onClick={() => onGo("approvals")} className="text-[13px] font-medium text-link hover:underline">Review and approve →</button>}
                    </div>
                    <ol className="grid grid-cols-7 gap-1" aria-label={`Phase ${step + 1} of ${RELEASE_PHASES.length}`}>
                      {RELEASE_PHASES.map((ph, i) => (
                        <li key={ph} title={ph} className="flex flex-col gap-1">
                          <span className={cx("h-1.5 rounded-full", i < step ? "bg-fill-green" : i === step ? "bg-accent" : "bg-tone-gray-bg")} />
                          <span className={cx("hidden truncate text-[11px] sm:block", i === step ? "font-medium text-text" : "text-faint")}>{ph}</span>
                        </li>
                      ))}
                    </ol>
                    <span className="text-xs text-muted">{items.length ? `${done} of ${items.length} items delivered or ready for you to test` : "Scope being planned"}</span>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

function History({ projectIds, viewerId, viewerName }: { projectIds: Set<string>; viewerId: string | null; viewerName: string }) {
  const { fullState: state } = useStore();
  const mine = state.decisions
    .filter((d) => d.projectId && projectIds.has(d.projectId) && d.source === "Client" && (d.decidedBy === viewerId || d.decidedBy === `client:${viewerName}`))
    .sort((a, b) => b.date.localeCompare(a.date));
  const requests = state.items.filter((i) => projectIds.has(i.projectId) && i.source === "Client request").length;
  if (!mine.length) return <Empty icon={<Gavel size={22} />} title="No approvals yet" body={`Your release approvals and change requests will be listed here.${requests ? ` You've raised ${requests} request${requests === 1 ? "" : "s"}; see Requests.` : ""}`} />;
  return (
    <ul className="flex flex-col gap-2">
      {mine.map((d) => (
        <li key={d.id} className="rounded-xl border border-line px-4 py-3">
          <div className="flex flex-wrap items-center gap-2"><span className="flex-1 text-sm font-medium">{d.title}</span><span className="text-[13px] text-muted">{formatDate(d.date)} · {byId(state.projects, d.projectId)?.name}</span></div>
          {d.rationale && <p className="mt-1 text-[13px] text-muted">{d.rationale}</p>}
        </li>
      ))}
    </ul>
  );
}

function SignOffs({ client, releases, viewerName, viewerId, preview }: { client: Client; releases: ReturnType<typeof useStore>["state"]["releases"]; viewerName: string; viewerId: string | null; preview: boolean }) {
  const { fullState: state, actions } = useStore();
  const [comment, setComment] = useState<Record<string, string>>({});
  const [rejecting, setRejecting] = useState<string | null>(null);
  if (!releases.length) return <Empty icon={<CheckCircle2 size={22} />} title="Nothing to approve" body="When a release is ready for your acceptance testing, it shows up here for your approval." />;
  return (
    <ul className="flex flex-col gap-4">
      {releases.map((r) => {
        const p = byId(state.projects, r.projectId)!;
        const items = state.items.filter((i) => i.releaseId === r.id && i.type !== "Epic");
        const signed = r.evidence["uat-signoff"];
        return (
          <li key={r.id} className="rounded-xl border border-line p-5">
            <div className="flex flex-wrap items-center gap-2">
              <ProjectIcon letter={p.letter} tone={p.tone} size={20} />
              <h2 className="font-semibold">{p.name} · v{r.version} {r.name}</h2>
              <span className="flex-1" />
              <span className="text-[13px] text-muted">UAT ends {formatDate(r.targetDate)}</span>
            </div>
            <p className="mt-2 text-[13px] text-muted">Test these {items.length} items in the UAT environment, then approve the release or ask for changes. Your approval is needed before it can go live, together with the project manager&apos;s.</p>{r.notes && <p className="mt-2 rounded-md bg-callout px-3 py-2 text-[13px]"><span className="font-medium">Release notes: </span>{r.notes}</p>}
            <ul className="mt-3 grid gap-1 sm:grid-cols-2">
              {items.slice(0, 8).map((i) => <li key={i.id} className="flex items-center gap-2 truncate text-[13px]"><Check size={13} className="shrink-0 text-tone-green" /><span className="text-muted">{i.code}</span> {i.title}</li>)}
              {items.length > 8 && <li className="text-[13px] text-muted">+{items.length - 8} more</li>}
            </ul>
            {signed ? (
              <p className="mt-4 flex items-center gap-2 rounded-md bg-tone-green-bg px-3 py-2 text-[13px] text-tone-green"><CheckCircle2 size={14} /> {signed.note}</p>
            ) : (
              <div className="mt-4 flex flex-col gap-2">
                <Textarea aria-label="Comment" value={comment[r.id] ?? ""} onChange={(e) => setComment({ ...comment, [r.id]: e.target.value })} placeholder={rejecting === r.id ? "What needs to change before you can accept? (required)" : "Comment (optional)"} className="min-h-[64px]" />
                <div className="flex flex-wrap gap-2">
                  <Button variant="primary" onClick={() => { if (preview) return; actions.clientSignoffUat(r.id, true, comment[r.id] ?? "", viewerName, viewerId); setRejecting(null); }} disabled={preview}><Check size={14} /> Approve release</Button>
                  <Button disabled={preview || (rejecting === r.id && !(comment[r.id] ?? "").trim())} onClick={() => { if (rejecting !== r.id) return setRejecting(r.id); if (preview) return; actions.clientSignoffUat(r.id, false, comment[r.id]!.trim(), viewerName, viewerId); setRejecting(null); setComment({ ...comment, [r.id]: "" }); }}><X size={14} /> {rejecting === r.id ? "Send back with comment" : "Request changes"}</Button>
                </div>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function Validate({ client, items, viewerName, preview }: { client: Client; items: BacklogItem[]; viewerName: string; preview: boolean }) {
  const { fullState: state, actions } = useStore();
  const [open, setOpen] = useState<string | null>(items[0]?.id ?? null);
  const name = viewerName || client.name;
  if (!items.length) return <Empty icon={<ClipboardCheck size={22} />} title="All caught up" body="Every requirement shared with you has been validated." />;
  return (
    <div className="flex flex-col gap-3">
      <p className="text-[13px] text-muted">Confirm each requirement says what you need, and that its acceptance criteria are how you&apos;ll judge it done. Your project&apos;s Product Owner validates too; an item counts as validated once you both have.</p>
      <ul className="flex flex-col gap-2">
        {items.map((i) => {
          const p = byId(state.projects, i.projectId)!;
          const isOpen = open === i.id;
          return (
            <li key={i.id} className="rounded-xl border border-line">
              <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : i.id)} className="flex w-full items-center gap-3 px-4 py-3 text-left">
                <ProjectIcon letter={p.letter} tone={p.tone} size={18} />
                <span className="text-[13px] tabular-nums text-muted">{i.code}</span>
                <span className="min-w-0 flex-1 truncate text-sm font-medium">{i.title}</span>
                <Pill ok={!!i.reqValidation?.client} label="Requirement" />
                <Pill ok={!!i.acValidation?.client} label="Criteria" />
              </button>
              {isOpen && (
                <div className="anim-fade flex flex-col gap-4 border-t border-line px-4 py-4">
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wide text-muted">Requirement</div>
                    <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed">{i.description}</p>
                    <ValidateButton on={!!i.reqValidation?.client} po={!!i.reqValidation?.po} onToggle={(on) => !preview && actions.validateItem(i.id, "req", "client", on, name)} label="requirement" />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted"><ListChecks size={13} /> Acceptance criteria</div>
                    {i.acceptance.length ? (
                      <ul className="mt-1.5 flex flex-col gap-1">{i.acceptance.map((a, k) => <li key={k} className="flex gap-2 text-sm"><span className="text-faint">{k + 1}.</span>{a}</li>)}</ul>
                    ) : <p className="mt-1 text-[13px] text-faint">Not written yet. The team will add them.</p>}
                    {i.acceptance.length > 0 && <ValidateButton on={!!i.acValidation?.client} po={!!i.acValidation?.po} onToggle={(on) => !preview && actions.validateItem(i.id, "ac", "client", on, name)} label="criteria" />}
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function ValidateButton({ on, po, onToggle, label }: { on: boolean; po: boolean; onToggle: (on: boolean) => void; label: string }) {
  return (
    <div className="mt-2.5 flex flex-wrap items-center gap-3">
      {on ? (
        <><Tag tone="green"><Check size={12} /> You validated</Tag><button type="button" onClick={() => onToggle(false)} className="text-[13px] text-muted hover:text-text hover:underline">Undo</button></>
      ) : (
        <Button size="sm" variant="primary" onClick={() => onToggle(true)}><ClipboardCheck size={13} /> Validate {label}</Button>
      )}
      <span className="text-xs text-muted">Product Owner: {po ? "validated" : "not yet"}</span>
    </div>
  );
}

function Pill({ ok, label }: { ok: boolean; label: string }) {
  return <span className={cx("hidden items-center gap-1 rounded-full px-2 py-0.5 text-xs sm:flex", ok ? "bg-tone-green-bg text-tone-green" : "bg-tone-gray-bg text-muted")}>{ok && <Check size={11} />}{label}</span>;
}

function Reports({ reports }: { reports: SentReport[] }) {
  const [open, setOpen] = useState<string | null>(reports[0]?.id ?? null);
  if (!reports.length) return <Empty icon={<FileText size={22} />} title="No reports yet" body="Status reports your project team sends you will be kept here." />;
  return (
    <ul className="flex flex-col gap-2">
      {reports.map((r) => (
        <li key={r.id} className="rounded-xl border border-line">
          <button type="button" aria-expanded={open === r.id} onClick={() => setOpen(open === r.id ? null : r.id)} className="flex w-full flex-wrap items-center gap-3 px-4 py-3 text-left">
            <FileText size={16} className="text-muted" />
            <span className="flex-1 text-sm font-medium">
              {r.frozen ? `${r.templateName} · ${r.scopeLabel}` : r.narrative}
              {r.version > 1 && <Tag className="ml-2">Corrected version</Tag>}
            </span>
            <span className="text-[13px] text-muted">{r.frozen ? r.period.label.split(" · ").pop() : ""} · sent {formatDate(r.sentAt.slice(0, 10))}</span>
          </button>
          {open === r.id && (
            <div className="anim-fade border-t border-line px-4 py-5">
              {r.message && <p className="mb-4 text-sm">{r.message}</p>}
              <SentReportView r={r} drill={false} />
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

function Requests({ client, projectIds, viewerName, preview }: { client: Client; projectIds: string[]; viewerName: string; preview: boolean }) {
  const { fullState: state, actions } = useStore();
  const [pid, setPid] = useState(projectIds[0] ?? "");
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const mine = state.items.filter((i) => projectIds.includes(i.projectId) && i.source === "Client request").sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return (
    <div className="grid gap-6 md:grid-cols-[1fr_1fr]">
      <form className="flex flex-col gap-4 rounded-xl border border-line p-5" onSubmit={(e) => { e.preventDefault(); if (!title.trim() || preview) return; actions.clientRequest(pid, title.trim(), desc.trim(), viewerName || client.name); setTitle(""); setDesc(""); }}>
        <h2 className="flex items-center gap-2 font-semibold"><MessageSquarePlus size={16} /> Raise a request</h2>
        <Field label="Project">{(id) => <select id={id} value={pid} onChange={(e) => setPid(e.target.value)} className="h-9 rounded-md border border-line bg-bg px-2.5 text-sm">{projectIds.map((p) => <option key={p} value={p}>{byId(state.projects, p)?.name}</option>)}</select>}</Field>
        <Field label="What do you need?">{(id) => <Input id={id} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="One line, e.g. Export usage to Excel" />}</Field>
        <Field label="Details" optional>{(id) => <Textarea id={id} value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Who needs it, and why" />}</Field>
        <Button type="submit" variant="primary" disabled={!title.trim()} className="self-start">Send request</Button>
        <p className="text-xs text-muted">It goes straight into the project backlog, marked as a client request. You&apos;ll see its progress here.</p>
      </form>
      <div className="flex flex-col gap-2">
        <h2 className="text-sm font-semibold">Your requests</h2>
        {mine.length === 0 && <p className="text-[13px] text-muted">None yet.</p>}
        <ul className="flex flex-col gap-1.5">
          {mine.map((i) => (
            <li key={i.id} className="flex items-center gap-2 rounded-md border border-line px-3 py-2 text-[13px]">
              <span className="tabular-nums text-muted">{i.code}</span>
              <span className="min-w-0 flex-1 truncate">{i.title}</span>
              <StatusTag status={i.phase} />
              {isValidated(i.reqValidation) && <Tag tone="green">Agreed</Tag>}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function Empty({ icon, title, body }: { icon: React.ReactNode; title: string; body: string }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-line px-6 py-14 text-center">
      <span className="text-faint">{icon}</span>
      <div className="font-medium">{title}</div>
      <p className="max-w-sm text-[13px] text-muted">{body}</p>
    </div>
  );
}
