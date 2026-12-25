// Every change a user can make, with its validated input. The demo workspace and the server both read this list.
import { z } from "zod";

const id = z.string().min(1).max(80);
const txt = (max = 2000) => z.string().trim().max(max);
const opt = (max = 2000) => txt(max).nullable();
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const role = z.enum(["founder", "hr", "lead", "member"]);
const level = z.enum(["beginner", "intermediate", "senior"]);
const taskStatus = z.enum(["ready", "assigned", "in_progress", "blocked", "in_review", "testing", "done", "paused"]);
const httpUrl = z.string().trim().max(500).regex(/^https?:\/\/\S+$/i, "Enter a full link starting with https://");

export const ACTIONS = {
  "plan.refresh": z.object({ team_id: id, member_ids: z.array(id).max(60).nullable() }),
  "attendance.set": z.object({ member_id: id, date, status: z.enum(["present", "absent", "leave", "clear"]), note: opt(300) }),
  "task.update": z.object({
    task_id: id,
    status: taskStatus,
    completed_output: opt(),
    evidence_url: httpUrl.nullable(),
    evidence_path: opt(500),
    remaining: opt(),
    next_step: opt(),
    blocker_description: opt(),
    blocker_owner_role: role.nullable(),
  }),
  "report.submit": z.object({ team_id: id }),
  "assignment.reassign": z.object({ assignment_id: id, member_id: id, reason: txt(300).min(3, "Give a short reason") }),
  "assignment.shift": z.object({ member_id: id, task_id: id, reason: txt(300).min(3, "Give a short reason") }),
  "blocker.clear": z.object({ blocker_id: id, resolution: txt(500).min(3, "Say how it was resolved") }),
  "handover.save": z.object({
    project_id: id,
    to_team_id: id.nullable(),
    last_working_version: txt(500).min(3),
    commit_ref: opt(200),
    demo_link: httpUrl.nullable(),
    completed_work: txt().min(3),
    pending_issue: opt(),
    next_step: txt().min(3),
    responsible_member_id: id.nullable(),
  }),
  "handover.ack": z.object({ handover_id: id }),
  "incident.ack": z.object({ incident_id: id, owner_member_id: id.nullable() }),
  "incident.note": z.object({ incident_id: id, text: txt(1000).min(2) }),
  "notification.read": z.object({ notification_id: id.nullable() }),
  "summary.generate": z.object({}),
  "company.save": z.object({
    planning_time: hhmm,
    report_deadline: hhmm,
    work_end_time: hhmm,
    summary_time: hhmm,
    reminder_interval_min: z.number().int().min(15).max(240),
    ack_window_min: z.number().int().min(5).max(240),
    founder_escalation_min: z.number().int().min(5).max(600),
    deadline_risk_days: z.number().int().min(0).max(30),
    focus_areas: z.array(txt(80).min(2)).max(12),
    whatsapp_templates: z.record(z.string().max(40), z.object({ name: txt(120).min(1), language: txt(12).min(2) })),
  }),
  "team.save": z.object({
    id: id.nullable(),
    name: txt(60).min(2),
    working_days: z.array(z.number().int().min(0).max(6)).max(7),
    lead_member_id: id.nullable(),
    backup_member_id: id.nullable(),
  }),
  "member.save": z.object({
    id: id.nullable(),
    team_id: id.nullable(),
    full_name: txt(100).min(2),
    email: z.string().trim().toLowerCase().email().max(200).nullable(),
    phone: z.string().trim().regex(/^\+?\d{10,15}$/, "Use digits with country code, e.g. 919876543210").nullable(),
    job_role: txt(80),
    app_role: role,
    skills: z.array(txt(30).min(1)).max(15),
    level,
    hours_per_day: z.number().min(0).max(12),
    whatsapp_opt_in: z.boolean(),
    active: z.boolean(),
  }),
  "holiday.add": z.object({ date, name: txt(80).min(2) }),
  "holiday.remove": z.object({ id }),
  "project.create": z.object({
    type: z.enum(["client", "internal"]),
    name: txt(120).min(2),
    client_name: opt(120),
    brief: txt(6000).min(10, "Describe the work in a few sentences"),
    deliverables: txt(3000),
    acceptance_criteria: txt(3000),
    priority: z.enum(["urgent", "high", "medium", "low"]),
    due_date: date.nullable(),
    owning_team_id: id,
    lead_member_id: id.nullable(),
    backup_member_id: id.nullable(),
    repo_full_name: z.string().trim().regex(/^[\w.-]+\/[\w.-]+$/, "Use owner/repository").nullable(),
    live_url: httpUrl.nullable(),
    attachment_paths: z.array(txt(500)).max(10),
  }),
  "project.update": z.object({
    project_id: id,
    status: z.enum(["active", "blocked", "paused", "completed", "archived"]),
    repo_full_name: z.string().trim().regex(/^[\w.-]+\/[\w.-]+$/, "Use owner/repository").nullable(),
    base_branch: z.string().trim().regex(/^[\w./-]{1,100}$/),
    live_url: httpUrl.nullable(),
    vercel_project_id: opt(100),
    contributor_ids: z.array(id).max(60),
    reason: opt(300),
  }),
  "project.generate_tasks": z.object({ project_id: id }),
  "task.create": z.object({
    project_id: id,
    milestone_id: id.nullable(),
    title: txt(200).min(3),
    deliverable: txt(500).min(3),
    acceptance_check: txt(500).min(3),
    skill: txt(30).min(1),
    min_level: level,
    effort_hours: z.number().min(0.5).max(80),
  }),
  "check.save": z.object({
    id: id.nullable(),
    project_id: id,
    kind: z.enum(["uptime", "function"]),
    name: txt(100).min(2),
    url: httpUrl,
    expect_status: z.number().int().min(100).max(599),
    expect_text: opt(200),
    interval_min: z.number().int().min(15).max(1440),
    enabled: z.boolean(),
  }),
  "check.remove": z.object({ id }),
  "whatsapp.test": z.object({ member_id: id }),
  "submission.create": z.object({
    task_id: id,
    kind: z.enum(["code", "file"]),
    commit_message: opt(300),
    files: z
      .array(
        z.object({
          path: txt(400).min(1),
          action: z.enum(["add_or_change", "delete"]),
          storage_path: opt(600),
          size: z.number().int().min(0).max(5_000_000),
        }),
      )
      .min(1)
      .max(100),
  }),
  "submission.push": z.object({ submission_id: id }),
} as const;

export type ActionType = keyof typeof ACTIONS;
export type ActionPayload<K extends ActionType> = z.infer<(typeof ACTIONS)[K]>;
export type ActResult = { ok: true; message: string | null } | { ok: false; error: string };
