import { planTeamDay, type MemberCapacity } from "./planner";
import { addDays, daysBetween, fmtDate, isWorkingDay } from "./time";
import type { FounderSummary, Project, Role, SummaryItem, Viewer, WorkspaceData } from "./types";

export const isStaff = (v: Viewer) => v.roles.includes("founder") || v.roles.includes("hr");
export const hasRole = (v: Viewer, ...roles: Role[]) => roles.some((r) => v.roles.includes(r));

export function memberName(d: WorkspaceData, id: string | null | undefined): string {
  return d.members.find((m) => m.id === id)?.full_name ?? "Not set";
}
export function teamName(d: WorkspaceData, id: string | null | undefined): string {
  return d.teams.find((t) => t.id === id)?.name ?? "No team";
}
export function projectLabel(p: Project | undefined): string {
  if (!p) return "Unknown project";
  return p.client_name ? `${p.client_name} · ${p.name}` : p.name;
}

export function planFor(d: WorkspaceData, teamId: string, date: string) {
  return d.plans.find((p) => p.team_id === teamId && p.plan_date === date);
}

/** Capacity of a team for a date, from saved assignments. Reasons come from a dry run of the planner. */
export function teamCapacity(d: WorkspaceData, teamId: string, date: string): MemberCapacity[] {
  const team = d.teams.find((t) => t.id === teamId);
  if (!team) return [];
  const plan = planFor(d, teamId, date);
  const dry = planTeamDay({
    date, team, members: d.members, attendance: d.attendance, projects: d.projects, projectMembers: d.projectMembers,
    milestones: d.milestones, tasks: d.tasks, dependencies: d.dependencies, existing: d.assignments,
    planId: plan?.id ?? "none", dueTime: d.company.report_deadline,
  });
  return dry.capacity.map((c) => {
    const waiting = dry.create.filter((a) => a.member_id === c.member_id);
    if (c.availability === "absent" || c.availability === "leave") return c;
    const assigned = d.assignments
      .filter((a) => a.plan_date === date && a.status === "active" && a.member_id === c.member_id)
      .reduce((s, a) => s + a.effort_hours, 0);
    const spare = c.hours - assigned;
    const state = spare < 1 ? "full" : assigned > 0 ? "partial" : "unassigned";
    return {
      ...c,
      assigned_hours: assigned,
      state,
      reason: state === "full" ? null : waiting.length ? "Ready work is waiting — rerun allocation for this member" : c.reason,
    };
  });
}

export function capacityCounts(caps: MemberCapacity[]) {
  const inOffice = caps.filter((c) => c.state !== "away");
  return {
    scheduled: caps.length,
    present: inOffice.length,
    confirmed: caps.filter((c) => c.availability === "present").length,
    away: caps.length - inOffice.length,
    full: caps.filter((c) => c.state === "full").length,
    partial: caps.filter((c) => c.state === "partial").length,
    unassigned: caps.filter((c) => c.state === "unassigned").length,
    assigned: caps.filter((c) => c.state === "full" || c.state === "partial").length,
  };
}

/** Active assignments for a team and date that have no progress update for that date yet. */
export function pendingUpdates(d: WorkspaceData, teamId: string, date: string) {
  const ids = new Set(d.members.filter((m) => m.team_id === teamId).map((m) => m.id));
  return d.assignments.filter(
    (a) =>
      a.plan_date === date && a.status === "active" && ids.has(a.member_id) &&
      !d.updates.some((u) => u.task_id === a.task_id && u.plan_date === date),
  );
}

export type LiveHealth = "healthy" | "degraded" | "down" | "unknown" | "not_configured";

export function projectHealth(d: WorkspaceData, projectId: string) {
  const deployments = d.deployments.filter((x) => x.project_id === projectId).sort((a, b) => b.created_at.localeCompare(a.created_at));
  const checks = d.checks.filter((c) => c.project_id === projectId && c.enabled);
  let live: LiveHealth = "not_configured";
  if (checks.length) {
    if (checks.some((c) => c.kind === "uptime" && c.last_result === "fail")) live = "down";
    else if (checks.some((c) => c.last_result === "fail")) live = "degraded";
    else if (checks.every((c) => c.last_result === "ok")) live = "healthy";
    else live = "unknown";
  }
  return {
    latest: deployments[0],
    lastProduction: deployments.find((x) => x.environment === "production" && x.state === "succeeded"),
    latestPreview: deployments.find((x) => x.environment === "preview"),
    live,
    checks,
  };
}

export const LIVE_LABEL: Record<LiveHealth, string> = {
  healthy: "Live healthy",
  degraded: "Live degraded",
  down: "Live down",
  unknown: "Live status unknown",
  not_configured: "Monitoring not configured",
};

/** Evening summary for the founder. `base` is the workspace path prefix used for links. */
export function buildSummary(d: WorkspaceData, date: string, base: string): Omit<FounderSummary, "id" | "generated_at"> {
  const project = (id: string) => d.projects.find((p) => p.id === id);
  const taskOf = (id: string) => d.tasks.find((t) => t.id === id);
  const delivered: SummaryItem[] = d.updates
    .filter((u) => u.plan_date === date && u.completed_output)
    .map((u) => ({
      text: `${u.submitted_by_name}: ${u.completed_output} (${projectLabel(project(taskOf(u.task_id)?.project_id ?? ""))})`,
      link: `${base}/projects/${taskOf(u.task_id)?.project_id ?? ""}?tab=tasks`,
      evidence: u.evidence_url,
    }));
  const deadlines_at_risk: SummaryItem[] = d.projects
    .filter((p) => p.status === "active" && p.type === "client" && p.due_date)
    .map((p) => {
      const open = d.tasks.filter((t) => t.project_id === p.id && t.status !== "done");
      const hours = open.reduce((s, t) => s + t.remaining_hours, 0);
      return { p, open, hours, days: daysBetween(date, p.due_date!) };
    })
    .filter((x) => x.open.length > 0 && x.days <= d.company.deadline_risk_days + 3 && (x.days <= d.company.deadline_risk_days || x.hours > x.days * 12))
    .map((x) => ({
      text: `${projectLabel(x.p)} is due ${fmtDate(x.p.due_date)} with ${x.open.length} open tasks (${x.hours} hours of work left)`,
      link: `${base}/projects/${x.p.id}`,
    }));
  const blocked: SummaryItem[] = d.blockers
    .filter((b) => b.status === "open")
    .map((b) => ({
      text: `${taskOf(b.task_id)?.title ?? "Task"} — ${b.description} (waiting on ${memberName(d, b.owner_member_id)})`,
      link: `${base}/projects/${b.project_id}?tab=tasks`,
    }));
  const pending_reports: SummaryItem[] = d.teams
    .filter((t) => isWorkingDay(t, date, d.holidays) && planFor(d, t.id, date))
    .filter((t) => !d.leadReports.some((r) => r.team_id === t.id && r.plan_date === date))
    .map((t) => ({
      text: `${t.name}: update pending from ${memberName(d, t.lead_member_id)} (${pendingUpdates(d, t.id, date).length} assignments without an update)`,
      link: `${base}/updates?team=${t.id}`,
    }));
  const open_incidents: SummaryItem[] = d.incidents
    .filter((i) => i.status !== "recovered" && (i.kind !== "deployment" || i.environment === "production" || i.status === "open"))
    .map((i) => ({ text: `${projectLabel(project(i.project_id))}: ${i.title} (${i.status})`, link: `${base}/projects/${i.project_id}?tab=incidents` }));
  const decisions_needed: SummaryItem[] = [
    ...d.projects
      .filter((p) => p.status === "active")
      .flatMap((p) => p.missing_decisions.map((m) => ({ text: `${projectLabel(p)}: ${m}`, link: `${base}/projects/${p.id}` }))),
    ...d.plans.filter((p) => p.plan_date === date && p.idea_pending).map((p) => ({
      text: `${teamName(d, p.team_id)} has spare capacity and the new project idea is still pending`,
      link: `${base}/capacity?team=${p.team_id}`,
    })),
  ];
  return { summary_date: date, delivered, deadlines_at_risk, blocked, pending_reports, open_incidents, decisions_needed };
}

export function teamsWorking(d: WorkspaceData, date: string) {
  return d.teams.filter((t) => isWorkingDay(t, date, d.holidays));
}

export function previousOfficeDay(d: WorkspaceData, teamId: string, date: string): string | null {
  const team = d.teams.find((t) => t.id === teamId);
  if (!team) return null;
  for (let i = 1; i <= 21; i++) {
    const day = addDays(date, -i);
    if (isWorkingDay(team, day, d.holidays)) return day;
  }
  return null;
}
