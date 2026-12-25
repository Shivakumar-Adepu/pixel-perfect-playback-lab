import { DEMO_IDEAS, DEMO_VIEWER } from "@/lib/domain/demo-data";
import { findDuplicateProject, keywordsOf, planTeamDay } from "@/lib/domain/planner";
import { buildSummary, memberName, planFor, projectLabel, teamName } from "@/lib/domain/selectors";
import { addDays } from "@/lib/domain/time";
import type { Assignment, Task, WorkspaceData } from "@/lib/domain/types";
import type { ActionPayload, ActionType, ActResult } from "./actions";

let seq = 0;
const nid = (p: string) => `${p}-${++seq}`;
const now = () => new Date().toISOString();

function audit(d: WorkspaceData, actor: string, entity: string, action: string, detail: string | null, entityId: string | null = null) {
  d.audit = [{ id: nid("au"), actor_name: actor, entity, entity_id: entityId, action, detail, created_at: now() }, ...d.audit];
}

function notify(d: WorkspaceData, key: string, kind: WorkspaceData["notifications"][number]["kind"], to: string | null, title: string, body: string, link: string) {
  if (d.notifications.some((n) => n.event_key === key)) return; // one notification per event
  d.notifications = [
    {
      id: nid("n"), event_key: key, kind, recipient_member_id: to, title, body, link, wa_status: "not_sent",
      wa_error: "Demo workspace: WhatsApp messages are never sent", read_at: null, created_at: now(),
    },
    ...d.notifications,
  ];
}

function apply(d: WorkspaceData, planId: string, teamId: string, date: string, only?: string[]) {
  const team = d.teams.find((t) => t.id === teamId)!;
  const res = planTeamDay({
    date, team, members: d.members, attendance: d.attendance, projects: d.projects, projectMembers: d.projectMembers,
    milestones: d.milestones, tasks: d.tasks, dependencies: d.dependencies, existing: d.assignments, planId,
    dueTime: d.company.report_deadline, ...(only ? { onlyMemberIds: only } : {}),
  });
  const stop = new Map(res.supersede.map((s) => [s.id, s.change_note] as const));
  d.assignments = [
    ...d.assignments.map((a) => (stop.has(a.id) ? { ...a, status: "superseded" as const, change_note: stop.get(a.id) ?? null } : a)),
    ...res.create.map((a): Assignment => ({ ...a, id: nid("as") })),
  ];
  const freed = new Set(d.assignments.filter((a) => stop.has(a.id)).map((a) => a.task_id));
  const given = new Map(res.create.map((a) => [a.task_id, a.member_id] as const));
  d.tasks = d.tasks.map((t) => {
    if (given.has(t.id)) return { ...t, assignee_member_id: given.get(t.id) ?? null, status: t.status === "ready" || t.status === "paused" ? "assigned" : t.status };
    if (freed.has(t.id) && t.status === "assigned") return { ...t, status: "ready", assignee_member_id: null };
    return t;
  });
  return res;
}

/** Plan one team's day in the demo: client work, then internal work, then one new project for whoever is left. */
export function demoPlan(d: WorkspaceData, teamId: string, date: string, only: string[] | null, actor: string): string {
  let plan = planFor(d, teamId, date);
  const first = !plan;
  if (!plan) {
    plan = { id: nid("plan"), team_id: teamId, plan_date: date, generated_at: now(), generated_by: actor, idea_pending: false, note: null };
    d.plans = [...d.plans, plan];
  }
  const res = apply(d, plan.id, teamId, date, only ?? undefined);
  let created = res.create.length;
  const spare = res.spare.filter((s) => s.hours >= 1 && (!only || only.includes(s.member_id)));
  if (spare.length) {
    const skills = new Set(spare.flatMap((s) => d.members.find((m) => m.id === s.member_id)?.skills ?? []));
    for (const idea of DEMO_IDEAS) {
      const kw = keywordsOf(idea.name, idea.problem, idea.target_users, idea.deliverables);
      const dup = findDuplicateProject(kw, d.projects);
      if (dup) {
        audit(d, "Planner", "project", "duplicate idea rejected", `“${idea.name}” overlaps the existing project “${d.projects.find((p) => p.id === dup.id)?.name ?? ""}”; no new project was created`, dup.id);
        continue;
      }
      if (!idea.tasks) continue;
      const pid = nid("p-gen");
      d.projects = [
        ...d.projects,
        {
          id: pid, type: "internal", name: idea.name, client_name: null, brief: idea.problem, deliverables: idea.deliverables,
          acceptance_criteria: idea.demo_goal ?? "", priority: "low", due_date: null, status: "active", owning_team_id: teamId,
          lead_member_id: d.teams.find((t) => t.id === teamId)?.lead_member_id ?? null, backup_member_id: null, repo_full_name: null,
          base_branch: "main", repo_last_synced_at: null, live_url: null, vercel_project_id: null, generated: true, problem: idea.problem,
          target_users: idea.target_users, demo_goal: idea.demo_goal ?? null, demo_date: addDays(date, 7), keywords: kw,
          missing_decisions: [], created_at: now(),
        },
      ];
      const ms = { id: nid("m"), project_id: pid, title: "First working demo", target_date: addDays(date, 7), status: "open" as const, position: 0 };
      d.milestones = [...d.milestones, ms];
      const tasks: Task[] = idea.tasks
        .filter(([, , , skill]) => skills.has(skill))
        .map(([title, deliverable, acceptance_check, skill], i) => ({
          id: nid("t-gen"), project_id: pid, milestone_id: ms.id, title, deliverable, acceptance_check, skill, min_level: "beginner",
          effort_hours: 5, remaining_hours: 5, status: "ready", assignee_member_id: null, next_step: null, completed_output: null,
          evidence_url: null, branch: null, pr_url: null, pr_number: null, position: 100 + i, updated_at: now(),
        }));
      d.tasks = [...d.tasks, ...tasks];
      audit(d, "Planner", "project", "created internal project", `“${idea.name}” (sample idea) for ${spare.length} members of ${teamName(d, teamId)} with spare capacity`, pid);
      break;
    }
    created += apply(d, plan.id, teamId, date, spare.map((s) => s.member_id)).create.length;
  }
  const lead = d.teams.find((t) => t.id === teamId)?.lead_member_id ?? null;
  if (first) {
    notify(d, `plan:${teamId}:${date}`, "morning_plan", lead, `Today's plan for ${teamName(d, teamId)}`, `${created} assignments are ready. Open the plan to see who is doing what.`, `/w/demo/today?team=${teamId}`);
  } else if (created || res.supersede.length) {
    notify(d, `plan-change:${teamId}:${date}:${nid("c")}`, "plan_change", lead, `Plan changed for ${teamName(d, teamId)}`, `${res.supersede.length} assignments stopped and ${created} added. Other members keep their plan.`, `/w/demo/today?team=${teamId}`);
  }
  audit(d, actor, "daily_plan", first ? "generated plan" : "refreshed plan", `${teamName(d, teamId)} · ${created} new assignments, ${res.supersede.length} stopped`, plan.id);
  return first ? `Plan generated with ${created} assignments` : `${created} assignments added, ${res.supersede.length} stopped; everything else is unchanged`;
}

const COMPANY_ONLY = "This action works in your company workspace. The demo keeps sample data only.";

export function demoAct<K extends ActionType>(prev: WorkspaceData, today: string, type: K, payload: ActionPayload<K>): { data: WorkspaceData; result: ActResult } {
  const d: WorkspaceData = { ...prev };
  const me = DEMO_VIEWER.name;
  const ok = (message: string | null = null) => ({ data: d, result: { ok: true as const, message } });
  const p = payload as Record<string, never>;
  switch (type) {
    case "plan.refresh": {
      const x = payload as ActionPayload<"plan.refresh">;
      return ok(demoPlan(d, x.team_id, today, x.member_ids, me));
    }
    case "attendance.set": {
      const x = payload as ActionPayload<"attendance.set">;
      d.attendance = d.attendance.filter((a) => !(a.member_id === x.member_id && a.date === x.date));
      if (x.status !== "clear") d.attendance = [...d.attendance, { id: nid("att"), member_id: x.member_id, date: x.date, status: x.status, note: x.note }];
      audit(d, me, "attendance", `marked ${x.status}`, `${memberName(d, x.member_id)} · ${x.date}`, x.member_id);
      const teamId = d.members.find((m) => m.id === x.member_id)?.team_id;
      if (teamId && x.date === today && planFor(d, teamId, today)) return ok(`Attendance saved. ${demoPlan(d, teamId, today, null, me)}`);
      return ok("Attendance saved");
    }
    case "task.update": {
      const x = payload as ActionPayload<"task.update">;
      const t = d.tasks.find((k) => k.id === x.task_id);
      if (!t) return { data: prev, result: { ok: false, error: "Task not found" } };
      d.tasks = d.tasks.map((k) =>
        k.id === t.id
          ? {
              ...k, status: x.status, completed_output: x.completed_output ?? k.completed_output, evidence_url: x.evidence_url ?? k.evidence_url,
              next_step: x.next_step ?? k.next_step, remaining_hours: x.status === "done" ? 0 : k.remaining_hours, updated_at: now(),
            }
          : k,
      );
      d.updates = [
        ...d.updates.filter((u) => !(u.task_id === t.id && u.plan_date === today)),
        {
          id: nid("u"), task_id: t.id, member_id: t.assignee_member_id, plan_date: today, submitted_by_name: me, completed_output: x.completed_output,
          evidence_url: x.evidence_url, evidence_path: null, remaining: x.remaining, next_step: x.next_step, new_status: x.status, created_at: now(),
        },
      ];
      if (x.status === "blocked" && x.blocker_description) {
        const role = x.blocker_owner_role ?? "hr";
        const owner = d.members.find((m) => m.app_role === role)?.id ?? null;
        d.blockers = [
          ...d.blockers,
          {
            id: nid("bl"), task_id: t.id, project_id: t.project_id, description: x.blocker_description, owner_role: role, owner_member_id: owner,
            raised_by_member_id: t.assignee_member_id, status: "open", resolution: null, created_at: now(), cleared_at: null,
          },
        ];
        notify(d, `blocker:${t.id}:${today}`, "blocker_request", owner, `Blocker on “${t.title}”`, x.blocker_description, `/w/demo/projects/${t.project_id}?tab=tasks`);
      }
      audit(d, me, "task", `status → ${x.status}`, t.title, t.id);
      return ok("Update saved");
    }
    case "report.submit": {
      const x = payload as ActionPayload<"report.submit">;
      if (!d.leadReports.some((r) => r.team_id === x.team_id && r.plan_date === today))
        d.leadReports = [...d.leadReports, { id: nid("lr"), team_id: x.team_id, plan_date: today, submitted_by_name: me, submitted_at: now() }];
      return ok("Daily report submitted. Reminders for today have stopped.");
    }
    case "assignment.reassign": {
      const x = payload as ActionPayload<"assignment.reassign">;
      const a = d.assignments.find((k) => k.id === x.assignment_id);
      if (!a) return { data: prev, result: { ok: false, error: "Assignment not found" } };
      d.assignments = d.assignments.map((k) => (k.id === a.id ? { ...k, member_id: x.member_id, source: "manual", change_note: x.reason, reason: `Adjusted by ${me}: ${x.reason}` } : k));
      d.tasks = d.tasks.map((k) => (k.id === a.task_id ? { ...k, assignee_member_id: x.member_id } : k));
      audit(d, me, "assignment", "reassigned", `${memberName(d, a.member_id)} → ${memberName(d, x.member_id)}: ${x.reason}`, a.id);
      return ok("Assignment moved. The planner will keep this change.");
    }
    case "blocker.clear": {
      const x = payload as ActionPayload<"blocker.clear">;
      const b = d.blockers.find((k) => k.id === x.blocker_id);
      if (!b) return { data: prev, result: { ok: false, error: "Blocker not found" } };
      d.blockers = d.blockers.map((k) => (k.id === b.id ? { ...k, status: "cleared", resolution: x.resolution, cleared_at: now() } : k));
      d.tasks = d.tasks.map((k) => (k.id === b.task_id && k.status === "blocked" ? { ...k, status: k.assignee_member_id ? "assigned" : "ready" } : k));
      notify(d, `blocker-cleared:${b.id}`, "blocker_cleared", b.raised_by_member_id, "Blocker cleared", `${b.description} — ${x.resolution}`, `/w/demo/projects/${b.project_id}?tab=tasks`);
      return ok("Blocker cleared and the assignee has been told");
    }
    case "handover.save": {
      const x = payload as ActionPayload<"handover.save">;
      const project = d.projects.find((k) => k.id === x.project_id);
      d.handovers = [
        { ...x, id: nid("ho"), from_team_id: project?.owning_team_id ?? null, created_by_name: me, created_at: now(), acknowledged_by_name: null, acknowledged_at: null },
        ...d.handovers,
      ];
      notify(d, `handover:${x.project_id}:${nid("h")}`, "handover", d.teams.find((t) => t.id === x.to_team_id)?.lead_member_id ?? null, `Handover: ${projectLabel(project)}`, x.next_step, "/w/demo/handover");
      return ok("Handover saved");
    }
    case "handover.ack": {
      d.handovers = d.handovers.map((h) => (h.id === p["handover_id"] ? { ...h, acknowledged_by_name: me, acknowledged_at: now() } : h));
      return ok("Handover acknowledged");
    }
    case "incident.ack": {
      const x = payload as ActionPayload<"incident.ack">;
      d.incidents = d.incidents.map((i) =>
        i.id === x.incident_id ? { ...i, status: i.status === "recovered" ? i.status : "acknowledged", acknowledged_by_name: me, acknowledged_at: now(), owner_member_id: x.owner_member_id ?? i.owner_member_id } : i,
      );
      return ok("Incident acknowledged");
    }
    case "incident.note": {
      const x = payload as ActionPayload<"incident.note">;
      d.incidents = d.incidents.map((i) => (i.id === x.incident_id ? { ...i, notes: [...i.notes, { at: now(), by: me, text: x.text }] } : i));
      return ok("Note added");
    }
    case "notification.read": {
      const x = payload as ActionPayload<"notification.read">;
      d.notifications = d.notifications.map((n) => (!x.notification_id || n.id === x.notification_id ? { ...n, read_at: n.read_at ?? now() } : n));
      return ok();
    }
    case "summary.generate": {
      const s = buildSummary(d, today, "/w/demo");
      d.summaries = [{ ...s, id: nid("sum"), generated_at: now() }, ...d.summaries.filter((k) => k.summary_date !== today)];
      return ok("Summary generated from today's records");
    }
    default:
      return { data: prev, result: { ok: false, error: COMPANY_ONLY } };
  }
}
