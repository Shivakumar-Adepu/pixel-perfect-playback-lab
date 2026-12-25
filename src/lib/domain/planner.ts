// Allocation rules for one team's office day. Pure: the same code runs in the demo workspace,
// in tests and on the server, which loads the rows and saves the result.
import { daysBetween, fmtDate } from "./time";
import type {
  Assignment,
  Attendance,
  Member,
  Milestone,
  Project,
  ProjectMember,
  Task,
  TaskDependency,
  Team,
} from "./types";
import { LEVEL_RANK, PRIORITY_RANK } from "./types";

export interface PlanInput {
  date: string;
  team: Team;
  members: Member[];
  attendance: Attendance[];
  projects: Project[];
  projectMembers: ProjectMember[];
  milestones: Milestone[];
  tasks: Task[];
  dependencies: TaskDependency[];
  /** Assignments already saved for this date, for every team. */
  existing: Assignment[];
  planId: string;
  dueTime: string;
  /** Limit new allocation to these members (used by "rerun for unassigned members"). */
  onlyMemberIds?: string[];
}

export type NewAssignment = Omit<Assignment, "id">;

export type Availability = "present" | "scheduled" | "absent" | "leave";

export interface MemberCapacity {
  member_id: string;
  availability: Availability;
  hours: number;
  assigned_hours: number;
  state: "full" | "partial" | "unassigned" | "away";
  reason: string | null;
}

export interface PlanResult {
  create: NewAssignment[];
  /** Existing assignments that must stop because the member is away. */
  supersede: { id: string; change_note: string }[];
  capacity: MemberCapacity[];
  /** Members who still have spare hours after client and internal work. */
  spare: { member_id: string; hours: number }[];
}

const OPEN: Task["status"][] = ["ready", "assigned", "in_progress", "paused"];
const MIN_SLOT = 0.5;

export function availabilityOf(memberId: string, date: string, attendance: Attendance[]): Availability {
  const row = attendance.find((a) => a.member_id === memberId && a.date === date);
  if (!row) return "scheduled";
  return row.status;
}

export function isActionable(task: Task, tasks: Task[], dependencies: TaskDependency[]): boolean {
  if (!OPEN.includes(task.status)) return false;
  return dependencies
    .filter((d) => d.task_id === task.id)
    .every((d) => tasks.find((t) => t.id === d.depends_on_task_id)?.status === "done");
}

function skillFits(member: Member, task: Task): boolean {
  if (LEVEL_RANK[member.level] < LEVEL_RANK[task.min_level]) return false;
  return task.skill === "general" || member.skills.includes(task.skill);
}

export function planTeamDay(input: PlanInput): PlanResult {
  const { date, team, tasks, dependencies, projects } = input;
  const teamMembers = input.members.filter((m) => m.team_id === team.id && m.active);
  const avail = new Map(teamMembers.map((m) => [m.id, availabilityOf(m.id, date, input.attendance)] as const));
  const isIn = (id: string) => avail.get(id) === "present" || avail.get(id) === "scheduled";

  const active = input.existing.filter((a) => a.plan_date === date && a.status === "active");
  const supersede = active
    .filter((a) => a.plan_id === input.planId && avail.has(a.member_id) && !isIn(a.member_id))
    .map((a) => ({ id: a.id, change_note: `Member marked ${avail.get(a.member_id) ?? "absent"} after the plan was issued` }));
  const stopped = new Set(supersede.map((s) => s.id));
  const kept = active.filter((a) => !stopped.has(a.id));

  const used = new Map<string, number>();
  for (const a of kept) used.set(a.member_id, (used.get(a.member_id) ?? 0) + a.effort_hours);
  const takenTasks = new Set(kept.map((a) => a.task_id));
  const remaining = (m: Member) => m.hours_per_day - (used.get(m.id) ?? 0);

  const projectById = new Map(projects.map((p) => [p.id, p] as const));
  const milestoneById = new Map(input.milestones.map((m) => [m.id, m] as const));
  const memberById = new Map(input.members.map((m) => [m.id, m] as const));

  const canAccess = (m: Member, p: Project) =>
    p.type === "internal" ||
    p.owning_team_id === team.id ||
    input.projectMembers.some((pm) => pm.project_id === p.id && pm.member_id === m.id);

  const candidates = tasks
    .filter((t) => {
      const p = projectById.get(t.project_id);
      return p?.status === "active" && !takenTasks.has(t.id) && isActionable(t, tasks, dependencies);
    })
    .sort((a, b) => {
      const pa = projectById.get(a.project_id)!;
      const pb = projectById.get(b.project_id)!;
      if (pa.type !== pb.type) return pa.type === "client" ? -1 : 1; // A before B
      const started = Number(b.status === "in_progress") - Number(a.status === "in_progress");
      if (started) return started;
      const pr = PRIORITY_RANK[pa.priority] - PRIORITY_RANK[pb.priority];
      if (pr) return pr;
      const due = (pa.due_date ?? "9999").localeCompare(pb.due_date ?? "9999");
      if (due) return due;
      const ms =
        (milestoneById.get(a.milestone_id ?? "")?.position ?? 99) - (milestoneById.get(b.milestone_id ?? "")?.position ?? 99);
      return ms || a.position - b.position || a.id.localeCompare(b.id);
    });

  const eligible = teamMembers.filter(
    (m) => isIn(m.id) && (!input.onlyMemberIds || input.onlyMemberIds.includes(m.id)),
  );
  const create: NewAssignment[] = [];
  const unmatched: Task[] = [];

  for (const task of candidates) {
    const project = projectById.get(task.project_id)!;
    const owner = task.assignee_member_id ? memberById.get(task.assignee_member_id) : undefined;
    let chosen: Member | undefined;
    let reason = "";

    if (owner && (task.status === "in_progress" || task.status === "assigned" || task.status === "paused")) {
      if (owner.team_id !== team.id) continue; // another team continues it on their office day
      if (isIn(owner.id)) {
        if (eligible.includes(owner) && remaining(owner) >= MIN_SLOT) {
          chosen = owner;
          reason =
            task.status === "paused"
              ? "Resumes the task you paused for urgent work"
              : `Continues your ${project.type} task from the last office day`;
        } else continue;
      } else {
        // Owner is away: cover only when the client deadline is close.
        const urgent =
          project.type === "client" &&
          (PRIORITY_RANK[project.priority] <= 1 || (project.due_date !== null && daysBetween(date, project.due_date) <= 3));
        if (!urgent) continue;
        reason = `Covering for ${owner.full_name}, who is away today`;
      }
    }

    if (!chosen) {
      const fits = eligible
        .filter((m) => remaining(m) >= MIN_SLOT && canAccess(m, project) && skillFits(m, task))
        .sort(
          (a, b) =>
            (used.get(a.id) ?? 0) - (used.get(b.id) ?? 0) ||
            LEVEL_RANK[a.level] - LEVEL_RANK[b.level] ||
            a.full_name.localeCompare(b.full_name),
        );
      chosen = fits[0];
      if (!chosen) {
        unmatched.push(task);
        continue;
      }
      if (!reason) {
        const skill = task.skill === "general" ? "open to any skill" : `matches your ${task.skill} skill`;
        reason =
          project.type === "client"
            ? `Client work${project.due_date ? ` due ${fmtDate(project.due_date)}` : ""} · ${skill}`
            : `Spare capacity after client work · ${project.name} · ${skill}`;
      }
    }

    const hours = Math.min(task.remaining_hours > 0 ? task.remaining_hours : task.effort_hours, remaining(chosen));
    const deps = dependencies
      .filter((d) => d.task_id === task.id)
      .map((d) => tasks.find((t) => t.id === d.depends_on_task_id)?.title)
      .filter((t): t is string => Boolean(t));
    create.push({
      plan_id: input.planId,
      plan_date: date,
      member_id: chosen.id,
      task_id: task.id,
      project_id: task.project_id,
      action: task.next_step ? `${task.title} — next: ${task.next_step}` : task.title,
      definition_of_done: `${task.deliverable}. Check: ${task.acceptance_check}`,
      effort_hours: Math.round(hours * 2) / 2,
      due_time: input.dueTime,
      dependencies_note: deps.length ? `Builds on: ${deps.join("; ")}` : null,
      reason,
      source: "planner",
      status: "active",
      change_note: null,
    });
    used.set(chosen.id, (used.get(chosen.id) ?? 0) + hours);
    takenTasks.add(task.id);
  }

  const blockedCount = tasks.filter((t) => t.status === "blocked" && projectById.get(t.project_id)?.status === "active").length;
  const capacity: MemberCapacity[] = teamMembers.map((m) => {
    const availability = avail.get(m.id) ?? "scheduled";
    const assigned = Math.round((used.get(m.id) ?? 0) * 2) / 2;
    if (availability === "absent" || availability === "leave") {
      return { member_id: m.id, availability, hours: m.hours_per_day, assigned_hours: 0, state: "away", reason: null };
    }
    const spare = m.hours_per_day - assigned;
    if (spare < 1) return { member_id: m.id, availability, hours: m.hours_per_day, assigned_hours: assigned, state: "full", reason: null };
    const needed = [...new Set(unmatched.filter((t) => !skillFits(m, t)).map((t) => t.skill))];
    const reason = needed.length
      ? `Remaining ready tasks need ${needed.join(", ")}, which ${m.full_name.split(" ")[0]} does not have yet`
      : blockedCount
        ? `No ready work left that fits; ${blockedCount} task${blockedCount === 1 ? " is" : "s are"} blocked`
        : "No ready client or internal work left that fits this member";
    return {
      member_id: m.id,
      availability,
      hours: m.hours_per_day,
      assigned_hours: assigned,
      state: assigned > 0 ? "partial" : "unassigned",
      reason,
    };
  });

  return {
    create,
    supersede,
    capacity,
    spare: capacity
      .filter((c) => c.state === "partial" || c.state === "unassigned")
      .map((c) => ({ member_id: c.member_id, hours: c.hours - c.assigned_hours })),
  };
}

/** Words that describe what a project is for; used to spot overlapping ideas whatever the title says. */
const STOP = new Set(
  "a an the and or for of to in on with by from at is are be this that it its as into our their your new app tool system portal platform project internal koderainfotech team teams".split(
    " ",
  ),
);
const SYNONYMS: Record<string, string> = {
  credential: "certificate",
  credentials: "certificate",
  certificates: "certificate",
  certification: "certificate",
  lookup: "verify",
  verification: "verify",
  verifying: "verify",
  validate: "verify",
  validation: "verify",
  check: "verify",
  checker: "verify",
  interns: "intern",
  internship: "intern",
  students: "student",
  trainee: "intern",
  trainees: "intern",
  tracking: "track",
  tracker: "track",
  attendance: "attend",
  onboarding: "onboard",
};

export function keywordsOf(...texts: (string | null | undefined)[]): string[] {
  const words = texts
    .join(" ")
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP.has(w))
    .map((w) => SYNONYMS[w] ?? w);
  return [...new Set(words)].sort();
}

/** Share of the smaller keyword set that also appears in the other one (0–1). */
export function overlap(a: string[], b: string[]): number {
  if (!a.length || !b.length) return 0;
  const set = new Set(b);
  return a.filter((w) => set.has(w)).length / Math.min(a.length, b.length);
}

export const DUPLICATE_THRESHOLD = 0.5;

export function findDuplicateProject<P extends Pick<Project, "id" | "keywords">>(keywords: string[], projects: P[]): P | undefined {
  return projects
    .map((p) => ({ p, score: overlap(keywords, p.keywords) }))
    .filter((x) => x.score >= DUPLICATE_THRESHOLD)
    .sort((a, b) => b.score - a.score)[0]?.p;
}
