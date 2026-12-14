"use client";

import Link from "next/link";
import { Check, Minus } from "lucide-react";
import { Panel } from "./parts";
import { PERMS, ROLE_SUMMARY, type AdminPerm } from "@/lib/admin-store";
import { ROLE_HELP, SYSTEM_ROLES } from "@/lib/types";
import type { AdminRole } from "@/lib/admin-types";

const ADMIN_ROLES: AdminRole[] = ["Super admin", "Support", "Billing"];
const PERM_LABEL: Record<AdminPerm, string> = {
  tenants: "Create, suspend and change tenants",
  billing: "Billing details and renewals",
  plans: "Plans, prices and report packaging",
  support: "Open a workspace for support",
  users: "Set passwords, lock and unlock users",
  admins: "Add and remove platform admins",
  settings: "Platform settings, widgets and defaults",
};

/** What each workspace role can do. Fixed by the access-control spec (v3.2); tenants assign roles, they don't redefine them. */
const WORKSPACE: { cap: string; v: [string, string, string, string, string] }[] = [
  { cap: "Users, roles and access", v: ["Full", "Add Team Members and Observers to own projects", "—", "—", "—"] },
  { cap: "Projects and work items", v: ["Full", "Own projects", "Own projects", "Read", "—"] },
  { cap: "Plan, roadmap and milestones", v: ["Full", "Own projects", "Update own work", "Read", "Published only"] },
  { cap: "Risks and issues", v: ["Full", "Own projects", "Create and update", "Read", "—"] },
  { cap: "Approval gates", v: ["When holding the gate role", "When holding the gate role", "When holding the gate role", "—", "Release (UAT) approval only"] },
  { cap: "Decisions", v: ["Full", "Own projects", "Read", "Read", "Own approvals only"] },
  { cap: "Reports", v: ["Get and configure", "Get the reports granted to the role", "Get the reports granted to the role", "Get the reports granted to the role", "Client reports sent to them"] },
  { cap: "Clients and portal", v: ["Full", "Own client portfolio", "—", "—", "Own account"] },
  { cap: "Publish to the client", v: ["Full", "Own projects", "—", "—", "—"] },
  { cap: "Demo requests", v: ["Confirm or reschedule", "Confirm or reschedule (own projects)", "View", "View", "Request and respond"] },
  { cap: "Workspace settings", v: ["Full", "—", "—", "—", "—"] },
];

function Cell({ v }: { v: string }) {
  if (v === "—") return <Minus size={14} className="text-faint" aria-label="No" />;
  if (v === "Full") return <span className="inline-flex items-center gap-1 text-tone-green"><Check size={14} /> Full</span>;
  return <span>{v}</span>;
}

export function RolesAndPermissions() {
  return (
    <>
      <Panel title="Workspace roles" right={<span className="text-xs text-muted">The same in every tenant</span>}>
        <div className="flex flex-col gap-4">
          <p className="text-[13px] text-muted">
            Access is a role on a scope: a person can be Project Manager on one project and Observer on another. Company membership alone gives no project access. Each tenant&apos;s Company Admin assigns roles and projects in their <b className="font-medium text-text">Users</b> page, and chooses which roles get which reports in <b className="font-medium text-text">Reports → Settings</b>. No one, including a Company Admin, can approve their own work at a gate.
          </p>
          <div className="overflow-x-auto rounded-lg border border-line">
            <table className="w-full min-w-[880px] text-[13px]">
              <thead>
                <tr className="border-b border-line bg-side text-left text-xs text-muted">
                  <th className="px-3 py-2 font-medium">Capability</th>
                  {SYSTEM_ROLES.map((r) => (
                    <th key={r} className="px-3 py-2 font-medium" title={ROLE_HELP[r]}>{r}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {WORKSPACE.map((row) => (
                  <tr key={row.cap} className="border-b border-line align-top last:border-0">
                    <td className="px-3 py-2 font-medium">{row.cap}</td>
                    {row.v.map((v, i) => (
                      <td key={i} className="px-3 py-2 text-muted"><Cell v={v} /></td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </Panel>

      <Panel title="Platform admin roles" right={<Link href="/admin/people" className="text-xs text-link hover:underline">Assign in Users</Link>}>
        <div className="flex flex-col gap-4">
          <p className="text-[13px] text-muted">Obelion staff who use this console. Everyone can read everything; these are the changes each role can make.</p>
          <div className="overflow-x-auto rounded-lg border border-line">
            <table className="w-full min-w-[560px] text-[13px]">
              <thead>
                <tr className="border-b border-line bg-side text-left text-xs text-muted">
                  <th className="px-3 py-2 font-medium">Can</th>
                  {ADMIN_ROLES.map((r) => (
                    <th key={r} className="px-3 py-2 text-center font-medium" title={ROLE_SUMMARY[r]}>{r}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(Object.keys(PERM_LABEL) as AdminPerm[]).map((p) => (
                  <tr key={p} className="border-b border-line last:border-0">
                    <td className="px-3 py-2">{PERM_LABEL[p]}</td>
                    {ADMIN_ROLES.map((r) => (
                      <td key={r} className="px-3 py-2 text-center">{PERMS[r].includes(p) ? <Check size={15} className="inline text-tone-green" aria-label="Yes" /> : <Minus size={14} className="inline text-faint" aria-label="No" />}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </Panel>
    </>
  );
}
