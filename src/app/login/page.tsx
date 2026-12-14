"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { ArrowRight, Building2, Eye, EyeOff, LifeBuoy, Lock, LogOut, ShieldCheck, Waypoints } from "lucide-react";
import { useStore } from "@/lib/store";
import { useAdmin } from "@/lib/admin-store";
import { Avatar, Button, Field, FieldError, Input, Logo, Select, Tag, Textarea } from "@/components/ui";

function LoginForm() {
  const { state, actions } = useStore();
  const admin = useAdmin();
  const router = useRouter();
  const next = useSearchParams().get("next") || "/";
  const [mode, setMode] = useState<"signin" | "forgot" | "sent" | "where">("signin");
  // A platform admin who is already signed in lands on the "where to" step.
  useEffect(() => {
    if (admin.ready && admin.me && mode === "signin") setMode("where");
  }, [admin.ready, admin.me, mode]);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [touched, setTouched] = useState<{ email?: boolean; password?: boolean }>({});
  const emailErr = !email.trim() ? "Enter your work email" : !/^\S+@\S+\.\S+$/.test(email.trim()) ? "That doesn't look like an email address" : null;
  const pwErr = !password ? "Enter your password" : null;

  const submit = (e?: React.FormEvent, as?: { email: string; password: string }) => {
    e?.preventDefault();
    const creds = as ?? { email, password };
    if (!as && (emailErr || pwErr)) {
      setTouched({ email: true, password: true });
      return;
    }
    setBusy(true);
    setError(null);
    window.setTimeout(() => {
      // One sign-in for everyone: platform admins first, then workspace users.
      const a = admin.actions.signIn(creds.email, creds.password);
      if (a === null) {
        setBusy(false);
        if (next.startsWith("/admin")) router.replace(next);
        else setMode("where");
        return;
      }
      if (a !== "notfound") {
        setBusy(false);
        setError(a);
        return;
      }
      const err = actions.signIn(creds.email, creds.password);
      setBusy(false);
      if (err) setError(err);
      else router.replace(next.startsWith("/admin") ? "/" : next);
    }, 450);
  };

  return (
    <div className="grid grid-cols-1 min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      <section className="relative hidden flex-col justify-between overflow-hidden border-r border-line bg-side p-10 lg:flex">
        <Logo height={34} />
        <div className="anim-enter max-w-md">
          <h1 className="text-[40px] font-bold leading-[1.1] tracking-[-0.02em]">Make what was agreed provable.</h1>
          <p className="mt-4 text-base leading-relaxed text-muted">
            Obelion PMO carries one chain from a project&apos;s vision to a signed-off release, and records every decision along the way.
          </p>
          <ul className="stagger mt-8 flex flex-col gap-3 text-sm">
            <li className="flex items-center gap-3"><ShieldCheck size={18} className="text-tone-green" /> Gates that can&apos;t be passed without evidence</li>
            <li className="flex items-center gap-3"><Waypoints size={18} className="text-tone-blue" /> Vision → KPIs → releases → work, traced</li>
            <li className="flex items-center gap-3"><Lock size={18} className="text-tone-purple" /> Decisions superseded, never edited away</li>
          </ul>
        </div>
        <p className="text-xs text-faint">© 2026 Obelion · Project Management Office</p>
      </section>

      <section className="flex items-center justify-center px-6 py-12">
        <div className="anim-enter w-full max-w-[380px]">
          <div className="mb-8 lg:hidden">
            <Logo height={30} />
          </div>

          {mode === "signin" && (
            <>
              <h2 className="text-2xl font-semibold tracking-tight">Welcome back</h2>
              <p className="mt-1.5 text-sm text-muted">Sign in to Obelion PMO. Workspace members and platform admins use the same sign-in.</p>
              <form onSubmit={submit} className="mt-7 flex flex-col gap-4">
                <Field label="Work email">
                  {(id) => (
                    <>
                      <Input id={id} type="email" autoComplete="email" autoFocus value={email} onChange={(e) => setEmail(e.target.value)} onBlur={() => email && setTouched((t) => ({ ...t, email: true }))} placeholder="you@company.com" aria-invalid={!!(touched.email && emailErr)} className={touched.email && emailErr ? "h-10 border-tone-red" : "h-10"} />
                      <FieldError>{touched.email && emailErr}</FieldError>
                    </>
                  )}
                </Field>
                <Field label="Password">
                  {(id) => (
                    <div className="relative">
                      <Input id={id} type={show ? "text" : "password"} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className="h-10 pr-10" />
                      <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide password" : "Show password"} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted hover:text-text">
                        {show ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                      <FieldError>{touched.password && pwErr}</FieldError>
                    </div>
                  )}
                </Field>
                {error && <p role="alert" className="anim-enter rounded-md bg-tone-red-bg px-3 py-2 text-[13px] text-tone-red">{error}</p>}
                <Button type="submit" variant="primary" className="h-10 text-sm" disabled={busy}>
                  {busy ? "Signing in…" : "Sign in"}
                </Button>
                <button type="button" onClick={() => setMode("forgot")} className="self-center text-[13px] text-link hover:underline">
                  Forgot password?
                </button>
              </form>
              <p className="mt-4 text-center text-[13px] text-muted">
                A client of ours? <a href="/portal" className="text-link hover:underline">Sign in to the client portal</a>
              </p>

              <div className="mt-10">
                <div className="mb-2.5 flex items-center gap-3 text-xs text-faint">
                  <span className="h-px flex-1 bg-line" />
                  Demo accounts · password demo1234
                  <span className="h-px flex-1 bg-line" />
                </div>
                <div className="stagger flex flex-col gap-1">
                  {state.users.filter((u) => u.active).map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => {
                        setEmail(u.email);
                        setPassword(u.password);
                        submit(undefined, { email: u.email, password: u.password });
                      }}
                      className="press group flex items-center gap-3 rounded-md px-2.5 py-2 text-left hover:bg-hover"
                    >
                      <Avatar name={u.name} tone={u.tone} size={28} />
                      <span className="min-w-0 flex-1">
                        <span className="block text-[13px] font-medium">{u.name}</span>
                        <span className="block text-xs text-muted">{u.role} · {u.title}</span>
                      </span>
                      <ArrowRight size={14} className="text-faint opacity-0 transition-opacity group-hover:opacity-100" />
                    </button>
                  ))}
                </div>
                <div className="mb-2 mt-5 px-2.5 text-xs font-medium text-faint">Platform admins</div>
                <div className="flex flex-col gap-1">
                  {admin.state.admins.filter((a) => a.status !== "Deactivated" && a.status !== "Invited").map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => {
                        setEmail(a.email);
                        setPassword(a.password);
                        submit(undefined, { email: a.email, password: a.password });
                      }}
                      className="press group flex items-center gap-3 rounded-md px-2.5 py-2 text-left hover:bg-hover"
                    >
                      <span className="flex size-7 items-center justify-center rounded-full bg-tone-purple-bg text-tone-purple"><ShieldCheck size={14} /></span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[13px] font-medium">{a.name}</span>
                        <span className="block text-xs text-muted">{a.role} · platform admin</span>
                      </span>
                      <ArrowRight size={14} className="text-faint opacity-0 transition-opacity group-hover:opacity-100" />
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {mode === "where" && <WhereTo onSignOut={() => { admin.actions.signOut(); setMode("signin"); setPassword(""); }} />}

          {mode === "forgot" && (
            <>
              <h2 className="text-2xl font-semibold tracking-tight">Reset your password</h2>
              <p className="mt-1.5 text-sm text-muted">We&apos;ll email you a link that works for 30 minutes.</p>
              <form onSubmit={(e) => { e.preventDefault(); setMode("sent"); }} className="mt-7 flex flex-col gap-4">
                <Field label="Work email">{(id) => <Input id={id} type="email" autoFocus value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" className="h-10" />}</Field>
                <Button type="submit" variant="primary" className="h-10 text-sm" disabled={!email}>Send reset link</Button>
                <button type="button" onClick={() => setMode("signin")} className="self-center text-[13px] text-link hover:underline">Back to sign in</button>
              </form>
            </>
          )}

          {mode === "sent" && (
            <div className="anim-enter">
              <h2 className="text-2xl font-semibold tracking-tight">Check your email</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted">If {email} has an account, a reset link is on its way. In this prototype no email is sent; use a demo account instead.</p>
              <Button className="mt-6" onClick={() => setMode("signin")}>Back to sign in</Button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

/** After a platform admin signs in: go to the admin console, or open a workspace for support. */
function WhereTo({ onSignOut }: { onSignOut: () => void }) {
  const { actions } = useStore();
  const admin = useAdmin();
  const router = useRouter();
  const me = admin.me!;
  const canSupport = admin.can("support");
  const tenants = admin.state.tenants.filter((t) => t.status !== "Cancelled");
  const [tenantId, setTenantId] = useState(tenants[0]?.id ?? "");
  const [reason, setReason] = useState("");
  const [tried, setTried] = useState(false);
  const minutes = admin.state.settings.supportMinutes;

  const open = () => {
    setTried(true);
    if (!reason.trim() || !tenantId) return;
    admin.actions.startSupport(tenantId, reason.trim());
    // Demo: every workspace opens the sample data, signed in as its owner.
    actions.startSession("u-rana");
    router.replace("/");
  };

  return (
    <div className="anim-enter">
      <Tag tone="purple"><ShieldCheck size={12} /> {me.role}</Tag>
      <h2 className="mt-3 text-2xl font-semibold tracking-tight">Where to, {me.name.split(" ")[0]}?</h2>
      <p className="mt-1.5 text-sm text-muted">You&apos;re signed in as a platform admin.</p>

      <button type="button" onClick={() => router.replace("/admin")} className="press group mt-6 flex w-full items-center gap-3 rounded-lg border border-line p-4 text-left hover:border-faint hover:bg-hover">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-tone-purple-bg text-tone-purple"><ShieldCheck size={18} /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold">Platform admin</span>
          <span className="block text-[13px] text-muted">Tenants, plans, people, audit log and settings</span>
        </span>
        <ArrowRight size={16} className="text-faint group-hover:text-text" />
      </button>

      <div className="mt-3 rounded-lg border border-line p-4">
        <div className="flex items-center gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-tone-orange-bg text-tone-orange"><LifeBuoy size={18} /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">Open a workspace for support</span>
            <span className="block text-[13px] text-muted">Signed in as the workspace owner for {minutes} minutes</span>
          </span>
        </div>
        {canSupport ? (
          <div className="mt-4 flex flex-col gap-3">
            <Field label="Workspace">
              {(id) => (
                <Select id={id} value={tenantId} onChange={(e) => setTenantId(e.target.value)} className="h-9">
                  {tenants.map((t) => <option key={t.id} value={t.id}>{t.name}{t.status !== "Active" ? ` · ${t.status}` : ""}</option>)}
                </Select>
              )}
            </Field>
            <Field label="Reason" hint="Shown to the owner and kept in the audit log">
              {(id) => (
                <>
                  <Textarea id={id} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Ticket #4412: report export shows a blank chart" className="min-h-[60px]" aria-invalid={tried && !reason.trim()} />
                  <FieldError>{tried && !reason.trim() && "Add a reason so the owner knows why you opened their workspace"}</FieldError>
                </>
              )}
            </Field>
            <Button variant="secondary" onClick={open}><Building2 size={14} /> Open workspace</Button>
            <p className="text-xs text-muted">The owner is notified. Demo: every workspace opens the sample data.</p>
          </div>
        ) : (
          <p className="mt-3 text-[13px] text-muted">Your role ({me.role}) can&apos;t open workspaces. Ask a super admin or support.</p>
        )}
      </div>

      <button type="button" onClick={onSignOut} className="mt-6 flex items-center gap-1.5 text-[13px] text-muted hover:text-text"><LogOut size={13} /> Sign out</button>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
