/** One lifecycle for backlog items, releases and approval gates. */
export const PHASES = [
  "Requirements",
  "Design",
  "Development",
  "Testing",
  "UAT",
  "Pre-release",
  "Released",
] as const;
export type Phase = (typeof PHASES)[number];

export const GATE_ROLES = [
  "Product Owner",
  "Product Manager",
  "Tech Lead",
  "QA Lead",
  "DevOps Lead",
  "Business Lead",
] as const;
export type GateRole = (typeof GATE_ROLES)[number];

/** Who signs off before a release may ENTER a phase. */
export const GATE_APPROVER: Record<Phase, GateRole | null> = {
  Requirements: null,
  Design: "Product Owner",
  Development: "Product Manager",
  Testing: "Tech Lead",
  UAT: "QA Lead",
  "Pre-release": "Business Lead",
  Released: "DevOps Lead",
};

export type Tone = "gray" | "red" | "orange" | "yellow" | "green" | "blue" | "purple" | "pink";

export type ItemStatus = "Todo" | "In progress" | "Blocked" | "Done";
export const ITEM_STATUSES: ItemStatus[] = ["Todo", "In progress", "Blocked", "Done"];

export type Priority = "Critical" | "High" | "Medium" | "Low";
export const PRIORITIES: Priority[] = ["Critical", "High", "Medium", "Low"];

export type TaskStatus = "Pending" | "In progress" | "Done";
export const TASK_STATUSES: TaskStatus[] = ["Pending", "In progress", "Done"];

export type RaidType = "Risk" | "Assumption" | "Issue" | "Dependency";
export const RAID_TYPES: RaidType[] = ["Risk", "Assumption", "Issue", "Dependency"];

export interface User {
  id: string;
  name: string;
  email: string;
  tone: Tone;
}

export interface Client {
  id: string;
  name: string;
  contactName: string;
  contactEmail: string;
  industry: string;
}

export interface Environment {
  id: string;
  name: string;
  url: string;
  status: "Healthy" | "Degraded" | "Down";
}

export interface Project {
  id: string;
  name: string;
  letter: string;
  tone: Tone;
  clientId: string;
  leadId: string;
  status: "Active" | "On hold" | "Completed";
  description: string;
  roles: Record<GateRole, string | null>;
  github: { repo: string; prefix: string; autoExport: boolean };
  environments: Environment[];
}

export interface Gate {
  to: Phase;
  requestedAt: string; // ISO date
  requestedBy: string;
}

export interface Release {
  id: string;
  projectId: string;
  version: string;
  name: string;
  phase: Phase;
  targetDate: string; // YYYY-MM-DD
  gate: Gate | null;
}

export interface BacklogItem {
  id: string;
  projectId: string;
  code: string;
  title: string;
  phase: Phase;
  status: ItemStatus;
  priority: Priority;
  releaseId: string | null;
  ownerId: string | null;
  kpiId: string | null;
  blockedSince?: string;
}

export interface Kpi {
  id: string;
  projectId: string;
  name: string;
  unit: string;
  current: number;
  target: number;
  direction: "higher" | "lower";
}

export interface Objective {
  id: string;
  projectId: string;
  title: string;
  kpiIds: string[];
}

export interface Milestone {
  id: string;
  projectId: string;
  title: string;
  date: string;
  done: boolean;
}

export interface Task {
  id: string;
  title: string;
  projectId: string | null;
  assigneeId: string;
  status: TaskStatus;
  due: string;
}

export interface RaidEntry {
  id: string;
  projectId: string;
  type: RaidType;
  title: string;
  severity: "Low" | "Medium" | "High";
  status: "Open" | "Closed";
  ownerId: string | null;
}

export interface Activity {
  id: string;
  at: string; // ISO datetime
  actorId: string;
  projectId: string | null;
  text: string;
}

export interface AppState {
  version: number;
  currentUserId: string;
  users: User[];
  clients: Client[];
  projects: Project[];
  releases: Release[];
  items: BacklogItem[];
  kpis: Kpi[];
  objectives: Objective[];
  milestones: Milestone[];
  tasks: Task[];
  raid: RaidEntry[];
  activity: Activity[];
}
