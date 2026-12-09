import type { AppState, BacklogItem, GateRole, Phase, Priority, ItemStatus } from "./types";

/**
 * Demo data. Everything the app shows is derived from this, so a number
 * means the same thing on every screen. Edit freely; bump SEED_VERSION to
 * force browsers to drop their saved copy.
 */
export const SEED_VERSION = 4;

const roles = (r: Partial<Record<GateRole, string | null>>): Record<GateRole, string | null> => ({
  "Product Owner": null,
  "Product Manager": null,
  "Tech Lead": null,
  "QA Lead": null,
  "DevOps Lead": null,
  "Business Lead": null,
  ...r,
});

let n = 0;
const perPrefix: Record<string, number> = {};
const item = (
  projectId: string,
  prefix: string,
  title: string,
  phase: Phase,
  status: ItemStatus,
  priority: Priority,
  releaseId: string | null,
  extra: Partial<BacklogItem> = {},
): BacklogItem => {
  n += 1;
  perPrefix[prefix] = (perPrefix[prefix] ?? 0) + 1;
  return {
    id: `itm-${n}`,
    projectId,
    code: `${prefix}-${String(perPrefix[prefix]).padStart(3, "0")}`,
    title,
    phase,
    status,
    priority,
    releaseId,
    ownerId: "u-rana",
    kpiId: null,
    ...extra,
  };
};

export function createSeed(): AppState {
  n = 0;
  for (const k of Object.keys(perPrefix)) delete perPrefix[k];
  const pnu = "p-pnu";
  const cg = "p-cloudgate";
  const go = "p-go";
  const ts = "p-tasama";
  const mob = "p-mobile";
  const bt = "p-beetline";

  const items: BacklogItem[] = [
    // PNU Cloud — 24 items
    item(pnu, "PNU", "Multi-cloud usage dashboard", "Released", "Done", "High", "r-pnu-090", { kpiId: "k-selfservice" }),
    item(pnu, "PNU", "Bilingual Arabic and English interface", "Released", "Done", "High", "r-pnu-090"),
    item(pnu, "PNU", "Single sign-on with university directory", "Released", "Done", "Critical", "r-pnu-090"),
    item(pnu, "PNU", "Immutable audit trail", "Pre-release", "In progress", "Critical", "r-pnu-100"),
    item(pnu, "PNU", "Cost alerts by department", "UAT", "In progress", "High", "r-pnu-100", { kpiId: "k-selfservice" }),
    item(pnu, "PNU", "Self-service VM requests", "UAT", "In progress", "High", "r-pnu-100", { kpiId: "k-selfservice" }),
    item(pnu, "PNU", "Incident paging integration", "Testing", "In progress", "High", "r-pnu-100", { kpiId: "k-incident" }),
    item(pnu, "PNU", "Enable write actions", "Development", "Blocked", "Critical", "r-pnu-100", { blockedSince: "2026-11-18" }),
    item(pnu, "PNU", "Uptime status page", "Development", "In progress", "Medium", "r-pnu-100", { kpiId: "k-uptime" }),
    item(pnu, "PNU", "Quota management per faculty", "Development", "Todo", "Medium", "r-pnu-100"),
    ...[
      "Backup policy templates",
      "Chargeback reports",
      "Tag governance rules",
      "Approval workflow for large VMs",
      "Arabic PDF export",
      "Tenant onboarding wizard",
      "Disaster recovery runbook",
      "NCA ECC control mapping",
      "Usage forecasting",
      "Service catalogue",
      "Mobile notifications",
      "Data residency report",
      "Researcher sandbox accounts",
      "Retention policy settings",
    ].map((t, i) => item(pnu, "PNU", t, "Requirements", "Todo", i < 4 ? "High" : "Medium", i < 6 ? "r-pnu-110" : null)),

    // CloudGate Platform
    item(cg, "CG", "Marketplace catalogue", "UAT", "In progress", "High", "r-cg-090", { ownerId: "u-fatima" }),
    item(cg, "CG", "Vendor onboarding", "UAT", "In progress", "Medium", "r-cg-090", { ownerId: "u-fatima" }),
    item(cg, "CG", "Billing & Payments", "Development", "In progress", "Critical", "r-cg-100", { ownerId: "u-kareem" }),
    item(cg, "CG", "Invoice PDF generation", "Development", "Todo", "High", "r-cg-100", { ownerId: "u-kareem" }),
    item(cg, "CG", "Usage metering", "Testing", "In progress", "High", "r-cg-100", { ownerId: "u-kareem" }),
    item(cg, "CG", "Partner API keys", "Requirements", "Todo", "Medium", null, { ownerId: "u-fatima" }),
    item(cg, "CG", "Role-based access", "Released", "Done", "High", null, { ownerId: "u-fatima" }),

    // GO Telecom Integration
    item(go, "GO", "GO API Connector", "Development", "In progress", "Critical", "r-go-100"),
    item(go, "GO", "SIM provisioning sync", "Development", "Todo", "High", "r-go-100"),
    item(go, "GO", "Number porting status feed", "Requirements", "Todo", "Medium", null),

    // TASAMA Multi-Cloud
    item(ts, "TS", "AWS Aggregation", "Testing", "In progress", "High", "r-ts-100", { ownerId: "u-lina" }),
    item(ts, "TS", "Azure Aggregation", "Development", "In progress", "High", "r-ts-100", { ownerId: "u-lina" }),
    item(ts, "TS", "Unified cost explorer", "Design", "Todo", "Medium", null, { ownerId: "u-lina" }),

    // PNU Mobile App
    item(mob, "MOB", "Student login", "Design", "In progress", "High", null, { ownerId: "u-kareem" }),
    item(mob, "MOB", "Course timetable", "Requirements", "Todo", "Medium", null, { ownerId: "u-kareem" }),

    // Beetline System
    item(bt, "BT", "Order intake form", "Requirements", "Todo", "Medium", null, { ownerId: "u-lina" }),
  ];

  return {
    version: SEED_VERSION,
    currentUserId: "u-rana",
    users: [
      { id: "u-rana", name: "Rana Khalil", email: "rana@opex.com.sa", tone: "purple" },
      { id: "u-fatima", name: "Fatima Al-Zahra", email: "fatima@opex.com.sa", tone: "pink" },
      { id: "u-kareem", name: "Kareem Mansour", email: "kareem@opex.com.sa", tone: "blue" },
      { id: "u-lina", name: "Lina Saeed", email: "lina@opex.com.sa", tone: "green" },
    ],
    clients: [
      { id: "c-nitc", name: "NITC / PNU", contactName: "Aldaana Almuqrin", contactEmail: "contact@nitc.example", industry: "Government" },
      { id: "c-go", name: "GO Telecom", contactName: "", contactEmail: "", industry: "Telecom" },
      { id: "c-tasama", name: "TASAMA", contactName: "Procurement office", contactEmail: "pmo@tasama.example", industry: "Technology" },
      { id: "c-yotta", name: "Yotta", contactName: "Delivery team", contactEmail: "delivery@yotta.example", industry: "Education" },
      { id: "c-beetline", name: "Beetline", contactName: "Operations", contactEmail: "ops@beetline.example", industry: "Logistics" },
      { id: "c-donatella", name: "Donatella", contactName: "", contactEmail: "", industry: "Retail" },
    ],
    projects: [
      {
        id: pnu, name: "PNU Cloud", letter: "P", tone: "purple", clientId: "c-nitc", leadId: "u-rana", status: "Active",
        description: "Self-service private cloud for Princess Nourah University faculties and research groups.",
        roles: roles({ "Product Owner": "u-rana", "Product Manager": "u-rana", "Tech Lead": "u-rana", "QA Lead": "u-rana", "DevOps Lead": "u-rana" }),
        github: { repo: "", prefix: "PNU", autoExport: false },
        environments: [
          { id: "e1", name: "Staging", url: "https://staging.pnu-cloud.example", status: "Healthy" },
          { id: "e2", name: "Production", url: "https://pnu-cloud.example", status: "Degraded" },
        ],
      },
      {
        id: cg, name: "CloudGate Platform", letter: "C", tone: "blue", clientId: "c-nitc", leadId: "u-fatima", status: "Active",
        description: "Cloud marketplace and billing gateway for government entities.",
        roles: roles({ "Product Owner": "u-fatima", "Product Manager": "u-rana", "Tech Lead": "u-kareem", "QA Lead": "u-lina", "DevOps Lead": "u-kareem", "Business Lead": "u-fatima" }),
        github: { repo: "opex/cloudgate", prefix: "CG", autoExport: true },
        environments: [{ id: "e3", name: "Staging", url: "https://staging.cloudgate.example", status: "Healthy" }],
      },
      {
        id: go, name: "GO Telecom Integration", letter: "G", tone: "orange", clientId: "c-go", leadId: "u-rana", status: "Active",
        description: "Connects GO Telecom provisioning systems to the customer portal.",
        roles: roles({ "Product Owner": "u-fatima", "Tech Lead": "u-kareem", "QA Lead": "u-lina" }),
        github: { repo: "", prefix: "GO", autoExport: false },
        environments: [],
      },
      {
        id: ts, name: "TASAMA Multi-Cloud", letter: "T", tone: "green", clientId: "c-tasama", leadId: "u-lina", status: "Active",
        description: "One view of spend and usage across AWS, Azure and local providers.",
        roles: roles({ "Product Owner": "u-lina", "Tech Lead": "u-kareem", "QA Lead": "u-rana" }),
        github: { repo: "", prefix: "TS", autoExport: false },
        environments: [],
      },
      {
        id: mob, name: "PNU Mobile App", letter: "M", tone: "yellow", clientId: "c-yotta", leadId: "u-kareem", status: "Active",
        description: "Student companion app.",
        roles: roles({ "Tech Lead": "u-kareem" }),
        github: { repo: "", prefix: "MOB", autoExport: false },
        environments: [],
      },
      {
        id: bt, name: "Beetline System", letter: "B", tone: "gray", clientId: "c-beetline", leadId: "u-lina", status: "On hold",
        description: "Order and dispatch system.",
        roles: roles({}),
        github: { repo: "", prefix: "BT", autoExport: false },
        environments: [],
      },
    ],
    releases: [
      { id: "r-pnu-090", projectId: pnu, version: "0.9.0", name: "Pilot", phase: "Released", targetDate: "2026-05-31", gate: null },
      { id: "r-pnu-100", projectId: pnu, version: "1.0.0", name: "Core Platform", phase: "Development", targetDate: "2026-09-30", gate: { to: "Testing", requestedAt: "2026-09-17", requestedBy: "u-kareem" } },
      { id: "r-pnu-110", projectId: pnu, version: "1.1.0", name: "Governance", phase: "Requirements", targetDate: "2027-03-31", gate: null },
      { id: "r-cg-090", projectId: cg, version: "0.9.0", name: "Marketplace Beta", phase: "UAT", targetDate: "2026-10-31", gate: { to: "Pre-release", requestedAt: "2026-11-20", requestedBy: "u-lina" } },
      { id: "r-cg-100", projectId: cg, version: "1.0.0", name: "Billing", phase: "Development", targetDate: "2026-11-30", gate: null },
      { id: "r-go-100", projectId: go, version: "1.0.0", name: "Connector", phase: "Development", targetDate: "2026-06-30", gate: null },
      { id: "r-ts-100", projectId: ts, version: "1.0.0", name: "Aggregation", phase: "Testing", targetDate: "2026-08-15", gate: null },
    ],
    items,
    kpis: [
      { id: "k-selfservice", projectId: pnu, name: "Self-service adoption", unit: "%", current: 20, target: 80, direction: "higher" },
      { id: "k-uptime", projectId: pnu, name: "Service uptime", unit: "%", current: 99.5, target: 99.9, direction: "higher" },
      { id: "k-incident", projectId: pnu, name: "Incident response time", unit: "min", current: 45, target: 15, direction: "lower" },
      { id: "k-cg-gmv", projectId: cg, name: "Marketplace vendors live", unit: "", current: 6, target: 20, direction: "higher" },
    ],
    objectives: [
      { id: "o1", projectId: pnu, title: "Faculties provision their own resources", kpiIds: ["k-selfservice"] },
      { id: "o2", projectId: pnu, title: "Run a dependable service", kpiIds: ["k-uptime"] },
      { id: "o3", projectId: pnu, title: "Resolve incidents fast", kpiIds: ["k-incident"] },
      { id: "o4", projectId: pnu, title: "Pass the NCA ECC audit", kpiIds: [] },
      { id: "o5", projectId: pnu, title: "Reach 10,000 active users", kpiIds: [] },
    ],
    milestones: [
      { id: "m1", projectId: pnu, title: "Q1 2026 · Pilot live", date: "2026-03-31", done: true },
      { id: "m2", projectId: pnu, title: "Q3 2026 · Core Platform", date: "2026-09-30", done: false },
      { id: "m3", projectId: pnu, title: "Q4 2026 · Governance", date: "2026-12-31", done: false },
      { id: "m4", projectId: cg, title: "Marketplace beta", date: "2026-10-31", done: false },
      { id: "m5", projectId: cg, title: "Billing go-live", date: "2027-01-31", done: false },
      { id: "m6", projectId: go, title: "Connector live", date: "2026-06-30", done: false },
      { id: "m7", projectId: ts, title: "Aggregation GA", date: "2027-02-15", done: false },
    ],
    tasks: [
      { id: "t1", title: "Re-plan Immutable audit trail", projectId: pnu, assigneeId: "u-rana", status: "Pending", due: "2026-11-24" },
      { id: "t2", title: "Chase GO API Connector dates", projectId: go, assigneeId: "u-rana", status: "Pending", due: "2026-11-30" },
      { id: "t3", title: "Close Q3 Core Platform milestone", projectId: pnu, assigneeId: "u-rana", status: "Pending", due: "2026-12-01" },
      { id: "t4", title: "Review v1.0.0 Testing gate", projectId: pnu, assigneeId: "u-rana", status: "In progress", due: "2026-12-02" },
      { id: "t5", title: "Unblock Enable write actions", projectId: pnu, assigneeId: "u-rana", status: "Pending", due: "2026-12-03" },
      { id: "t6", title: "Assign QA and DevOps Leads", projectId: pnu, assigneeId: "u-rana", status: "Pending", due: "2026-12-07" },
      { id: "t7", title: "Send weekly update to NITC", projectId: pnu, assigneeId: "u-rana", status: "Pending", due: "2026-12-08" },
      { id: "t8", title: "Prepare CloudGate UAT sign-off pack", projectId: cg, assigneeId: "u-fatima", status: "In progress", due: "2026-12-12" },
      { id: "t9", title: "Load-test usage metering", projectId: cg, assigneeId: "u-kareem", status: "Pending", due: "2026-12-15" },
    ],
    raid: [
      { id: "rd1", projectId: cg, type: "Risk", title: "Payment provider certification may slip", severity: "High", status: "Open", ownerId: "u-fatima" },
      { id: "rd2", projectId: go, type: "Dependency", title: "GO Telecom sandbox access", severity: "High", status: "Open", ownerId: "u-rana" },
    ],
    activity: [
      { id: "a1", at: "2026-11-20T10:12:00Z", actorId: "u-lina", projectId: cg, text: "requested the Pre-release gate for CloudGate v0.9.0" },
      { id: "a2", at: "2026-11-18T08:40:00Z", actorId: "u-rana", projectId: pnu, text: "marked “Enable write actions” as blocked" },
      { id: "a3", at: "2026-09-17T13:05:00Z", actorId: "u-kareem", projectId: pnu, text: "requested the Testing gate for PNU Cloud v1.0.0" },
      { id: "a4", at: "2026-09-13T09:30:00Z", actorId: "u-fatima", projectId: pnu, text: "approved the Development gate for PNU Cloud v1.0.0" },
    ],
  };
}
