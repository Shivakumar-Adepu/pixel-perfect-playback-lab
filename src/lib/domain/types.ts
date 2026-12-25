// Row shapes shared by the demo workspace, the browser and the server. Field names match the database columns.
export type Role = "founder" | "hr" | "lead" | "member";
export type Level = "beginner" | "intermediate" | "senior";
export type TaskStatus =
  | "ready"
  | "assigned"
  | "in_progress"
  | "blocked"
  | "in_review"
  | "testing"
  | "done"
  | "paused";
export type ProjectStatus = "active" | "blocked" | "paused" | "completed" | "archived";
export type ProjectType = "client" | "internal";
export type Priority = "urgent" | "high" | "medium" | "low";
export type AttendanceStatus = "present" | "absent" | "leave";

export interface TemplateMapping {
  name: string;
  language: string;
}

export interface Company {
  id: string;
  name: string;
  timezone: string;
  planning_time: string;
  report_deadline: string;
  work_end_time: string;
  summary_time: string;
  reminder_interval_min: number;
  ack_window_min: number;
  founder_escalation_min: number;
  deadline_risk_days: number;
  focus_areas: string[];
  whatsapp_templates: Record<string, TemplateMapping>;
  onboarding_done: boolean;
}

export interface Team {
  id: string;
  name: string;
  working_days: number[]; // 0 = Sunday … 6 = Saturday
  lead_member_id: string | null;
  backup_member_id: string | null;
}

export interface Member {
  id: string;
  team_id: string | null;
  user_id: string | null;
  full_name: string;
  email: string | null;
  phone: string | null;
  job_role: string;
  app_role: Role;
  skills: string[];
  level: Level;
  hours_per_day: number;
  whatsapp_opt_in: boolean;
  active: boolean;
}

export interface Attendance {
  id: string;
  member_id: string;
  date: string;
  status: AttendanceStatus;
  note: string | null;
}

export interface Holiday {
  id: string;
  date: string;
  name: string;
}

export interface Project {
  id: string;
  type: ProjectType;
  name: string;
  client_name: string | null;
  brief: string;
  deliverables: string;
  acceptance_criteria: string;
  priority: Priority;
  due_date: string | null;
  status: ProjectStatus;
  owning_team_id: string | null;
  lead_member_id: string | null;
  backup_member_id: string | null;
  repo_full_name: string | null;
  base_branch: string;
  repo_last_synced_at: string | null;
  live_url: string | null;
  vercel_project_id: string | null;
  generated: boolean;
  problem: string | null;
  target_users: string | null;
  demo_goal: string | null;
  demo_date: string | null;
  keywords: string[];
  missing_decisions: string[];
  created_at: string;
}

export interface ProjectMember {
  project_id: string;
  member_id: string;
}

export interface Milestone {
  id: string;
  project_id: string;
  title: string;
  target_date: string | null;
  status: "open" | "done";
  position: number;
}

export interface Task {
  id: string;
  project_id: string;
  milestone_id: string | null;
  title: string;
  deliverable: string;
  acceptance_check: string;
  skill: string;
  min_level: Level;
  effort_hours: number;
  remaining_hours: number;
  status: TaskStatus;
  assignee_member_id: string | null;
  next_step: string | null;
  completed_output: string | null;
  evidence_url: string | null;
  branch: string | null;
  pr_url: string | null;
  pr_number: number | null;
  position: number;
  updated_at: string;
}

export interface TaskDependency {
  task_id: string;
  depends_on_task_id: string;
}

export interface DailyPlan {
  id: string;
  team_id: string;
  plan_date: string;
  generated_at: string;
  generated_by: string;
  idea_pending: boolean;
  note: string | null;
}

export interface Assignment {
  id: string;
  plan_id: string;
  plan_date: string;
  member_id: string;
  task_id: string;
  project_id: string;
  action: string;
  definition_of_done: string;
  effort_hours: number;
  due_time: string;
  dependencies_note: string | null;
  reason: string;
  source: "planner" | "manual";
  status: "active" | "superseded" | "paused";
  change_note: string | null;
}

export interface ProgressUpdate {
  id: string;
  task_id: string;
  member_id: string | null;
  plan_date: string;
  submitted_by_name: string;
  completed_output: string | null;
  evidence_url: string | null;
  evidence_path: string | null;
  remaining: string | null;
  next_step: string | null;
  new_status: TaskStatus;
  created_at: string;
}

export interface LeadReport {
  id: string;
  team_id: string;
  plan_date: string;
  submitted_by_name: string;
  submitted_at: string;
}

export interface Blocker {
  id: string;
  task_id: string;
  project_id: string;
  description: string;
  owner_role: Role;
  owner_member_id: string | null;
  raised_by_member_id: string | null;
  status: "open" | "cleared";
  resolution: string | null;
  created_at: string;
  cleared_at: string | null;
}

export interface Handover {
  id: string;
  project_id: string;
  from_team_id: string | null;
  to_team_id: string | null;
  last_working_version: string;
  commit_ref: string | null;
  demo_link: string | null;
  completed_work: string;
  pending_issue: string | null;
  next_step: string;
  responsible_member_id: string | null;
  created_by_name: string;
  created_at: string;
  acknowledged_by_name: string | null;
  acknowledged_at: string | null;
}

export interface SubmissionFile {
  path: string;
  action: "add_or_change" | "delete";
  storage_path: string | null;
  size: number;
}

export interface Submission {
  id: string;
  task_id: string;
  project_id: string;
  member_id: string | null;
  kind: "code" | "file";
  commit_message: string | null;
  files: SubmissionFile[];
  status: "saved" | "pushing" | "pushed" | "failed" | "conflict";
  commit_sha: string | null;
  branch: string | null;
  pr_url: string | null;
  author_name: string | null;
  error: string | null;
  created_at: string;
  pushed_at: string | null;
}

export interface Deployment {
  id: string;
  project_id: string;
  provider: string;
  external_id: string;
  environment: "production" | "preview";
  state: "queued" | "building" | "succeeded" | "failed";
  commit_sha: string | null;
  branch: string | null;
  url: string | null;
  created_at: string;
  updated_at: string;
}

export interface MonitorCheck {
  id: string;
  project_id: string;
  kind: "uptime" | "function";
  name: string;
  url: string;
  expect_status: number;
  expect_text: string | null;
  interval_min: number;
  enabled: boolean;
  last_checked_at: string | null;
  last_ok_at: string | null;
  last_result: "ok" | "fail" | null;
  last_error: string | null;
  consecutive_failures: number;
  consecutive_successes: number;
}

export interface Incident {
  id: string;
  project_id: string;
  check_id: string | null;
  kind: "deployment" | "uptime" | "function";
  environment: string;
  dedupe_key: string;
  title: string;
  detail: string | null;
  status: "open" | "acknowledged" | "recovered";
  occurrences: number;
  first_seen_at: string;
  last_seen_at: string;
  last_ok_at: string | null;
  acknowledged_by_name: string | null;
  acknowledged_at: string | null;
  owner_member_id: string | null;
  recovered_at: string | null;
  notes: { at: string; by: string; text: string }[];
}

export type NotificationKind =
  | "morning_plan"
  | "plan_change"
  | "update_reminder"
  | "blocker_request"
  | "blocker_cleared"
  | "handover"
  | "incident_alert"
  | "incident_recovery"
  | "deadline_risk"
  | "founder_summary"
  | "test";

export interface Notification {
  id: string;
  event_key: string;
  kind: NotificationKind;
  recipient_member_id: string | null;
  title: string;
  body: string;
  link: string | null;
  // WhatsApp delivery state; the in-app copy always exists.
  wa_status: "not_sent" | "queued" | "accepted" | "sent" | "delivered" | "read" | "failed";
  wa_error: string | null;
  read_at: string | null;
  created_at: string;
}

export interface AuditEvent {
  id: string;
  actor_name: string;
  entity: string;
  entity_id: string | null;
  action: string;
  detail: string | null;
  created_at: string;
}

export interface SummaryItem {
  text: string;
  link: string | null;
  evidence?: string | null;
}

export interface FounderSummary {
  id: string;
  summary_date: string;
  delivered: SummaryItem[];
  deadlines_at_risk: SummaryItem[];
  blocked: SummaryItem[];
  pending_reports: SummaryItem[];
  open_incidents: SummaryItem[];
  decisions_needed: SummaryItem[];
  generated_at: string;
}

export interface IntegrationState {
  key: "whatsapp" | "github" | "vercel" | "ai" | "scheduler";
  label: string;
  state: "connected" | "not_configured" | "demo";
  detail: string;
}

export interface WorkspaceData {
  company: Company;
  teams: Team[];
  members: Member[];
  attendance: Attendance[];
  holidays: Holiday[];
  projects: Project[];
  projectMembers: ProjectMember[];
  milestones: Milestone[];
  tasks: Task[];
  dependencies: TaskDependency[];
  plans: DailyPlan[];
  assignments: Assignment[];
  updates: ProgressUpdate[];
  leadReports: LeadReport[];
  blockers: Blocker[];
  handovers: Handover[];
  submissions: Submission[];
  deployments: Deployment[];
  checks: MonitorCheck[];
  incidents: Incident[];
  notifications: Notification[];
  audit: AuditEvent[];
  summaries: FounderSummary[];
  integrations: IntegrationState[];
}

export interface Viewer {
  member_id: string | null;
  name: string;
  roles: Role[];
}

export const TASK_STATUS_LABEL: Record<TaskStatus, string> = {
  ready: "Ready",
  assigned: "Assigned",
  in_progress: "In Progress",
  blocked: "Blocked",
  in_review: "In Review",
  testing: "Testing",
  done: "Done",
  paused: "Paused",
};

export const LEVEL_RANK: Record<Level, number> = { beginner: 0, intermediate: 1, senior: 2 };
export const PRIORITY_RANK: Record<Priority, number> = { urgent: 0, high: 1, medium: 2, low: 3 };
export const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
