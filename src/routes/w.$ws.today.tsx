import { createFileRoute, Link } from "@tanstack/react-router";
import { RefreshCw } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { teamSearch } from "@/components/workdesk/search";
import { Empty, Field, PageHeader, Pick, pickTeam, Pill, STATUS_TONE, TeamTabs } from "@/components/workdesk/ui";
import { capacityCounts, hasRole, pendingUpdates, planFor, projectLabel, teamCapacity } from "@/lib/domain/selectors";
import { fmtDate, fmtDateTime, fmtTime, isWorkingDay, nextWorkingDay } from "@/lib/domain/time";
import { TASK_STATUS_LABEL, type Assignment } from "@/lib/domain/types";
import { useWorkspace } from "@/lib/workspace/context";

export const Route = createFileRoute("/w/$ws/today")({ validateSearch: teamSearch, component: TodayPage });

function TodayPage() {
  const w = useWorkspace();
  const { data, today, ws, viewer } = w;
  const search = Route.useSearch();
  const team = pickTeam(data, today, viewer.member_id, search.team);
  const [busy, setBusy] = useState(false);
  if (!team) return <Empty title="No teams yet">Add your teams in Teams and attendance to start planning.</Empty>;

  const working = isWorkingDay(team, today, data.holidays);
  const plan = planFor(data, team.id, today);
  const caps = teamCapacity(data, team.id, today);
  const counts = capacityCounts(caps);
  const teamIds = new Set(data.members.filter((m) => m.team_id === team.id).map((m) => m.id));
  const assignments = data.assignments.filter((a) => a.plan_date === today && a.status === "active" && teamIds.has(a.member_id));
  const pending = pendingUpdates(data, team.id, today);
  const blockers = data.blockers.filter((b) => b.status === "open" && data.projects.find((p) => p.id === b.project_id)?.owning_team_id === team.id);
  const incidents = data.incidents.filter((i) => i.status !== "recovered" && data.projects.find((p) => p.id === i.project_id)?.owning_team_id === team.id);
  const canPlan = hasRole(viewer, "founder", "hr") || (hasRole(viewer, "lead") && team.lead_member_id === viewer.member_id);
  const reported = data.leadReports.some((r) => r.team_id === team.id && r.plan_date === today);
  const handovers = data.handovers.filter((h) => h.to_team_id === team.id && !h.acknowledged_at);

  const stats = [
    { label: `${counts.present} in office · ${counts.assigned} assigned · ${counts.partial + counts.unassigned} available`, sub: `${counts.confirmed} confirmed present, ${counts.present - counts.confirmed} scheduled only, ${counts.away} away`, to: "/w/$ws/capacity" as const },
    { label: `${pending.length} updates pending`, sub: reported ? "Lead report submitted" : "Lead report: update pending", to: "/w/$ws/updates" as const },
    { label: `${blockers.length} open blockers`, sub: blockers[0]?.description ?? "Nothing is waiting on anyone", to: "/w/$ws/updates" as const },
  ];

  return (
    <>
      <PageHeader
        title="Today"
        sub={`${fmtDate(today)} · ${team.name}${plan ? ` · plan issued ${fmtDateTime(plan.generated_at)} by ${plan.generated_by}` : ""}`}
        actions={
          canPlan && working ? (
            <Button
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                await w.act("plan.refresh", { team_id: team.id, member_ids: null });
                setBusy(false);
              }}
            >
              <RefreshCw className={busy ? "animate-spin" : ""} aria-hidden />
              Generate or refresh today's plan
            </Button>
          ) : null
        }
      />
      <TeamTabs current={team.id} to="/w/$ws/today" />

      {!working ? (
        <Empty title={`${team.name} is not in office today`}>
          Next office day: {fmtDate(nextWorkingDay(team, today, data.holidays))}. Work continues from the last accepted update.
        </Empty>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {stats.map((s) => (
              <Link key={s.label} to={s.to} params={{ ws }} search={{ team: team.id }} className="rounded-lg border bg-card p-4 hover:border-primary">
                <p className="font-semibold">{s.label}</p>
                <p className="mt-1 truncate text-sm text-muted-foreground">{s.sub}</p>
              </Link>
            ))}
            <Link to="/w/$ws/alerts" params={{ ws }} className="rounded-lg border bg-card p-4 hover:border-primary">
              <p className="font-semibold">{incidents.length} open incidents</p>
              <p className="mt-1 truncate text-sm text-muted-foreground">{incidents[0]?.title ?? "No live project problems"}</p>
            </Link>
          </div>

          {plan?.idea_pending ? (
            <p className="mt-4 rounded-lg border bg-warning-soft px-4 py-3 text-sm text-warning">
              Some members still have spare hours. A new internal project idea is pending because the AI planning service did not respond; Workdesk will retry.
            </p>
          ) : null}
          {handovers.map((h) => (
            <Link key={h.id} to="/w/$ws/handover" params={{ ws }} className="mt-4 block rounded-lg border bg-info-soft px-4 py-3 text-sm text-info">
              <strong className="font-semibold">Handover waiting:</strong> {projectLabel(data.projects.find((p) => p.id === h.project_id))} — {h.next_step}
            </Link>
          ))}

          {!plan ? (
            <div className="mt-5">
              <Empty title="No plan yet for today">The planner runs at {fmtTime(data.company.planning_time)}. {canPlan ? "You can also generate it now." : ""}</Empty>
            </div>
          ) : (
            <ul className="mt-5 space-y-3">
              {caps.map((c) => {
                const m = data.members.find((x) => x.id === c.member_id);
                if (!m) return null;
                const mine = assignments.filter((a) => a.member_id === m.id);
                return (
                  <li key={m.id} className="rounded-lg border bg-card">
                    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b px-4 py-2.5">
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{m.full_name}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {m.job_role} · {c.state === "away" ? "not available" : `${c.assigned_hours} of ${c.hours} hours assigned`}
                        </p>
                      </div>
                      <Pill tone={STATUS_TONE[c.availability] ?? "neutral"}>
                        {c.availability === "present" ? "Confirmed present" : c.availability === "scheduled" ? "Scheduled" : c.availability === "leave" ? "On leave" : "Absent"}
                      </Pill>
                    </div>
                    {mine.length ? (
                      <ul className="divide-y">
                        {mine.map((a) => (
                          <AssignmentRow key={a.id} a={a} canEdit={canPlan} />
                        ))}
                      </ul>
                    ) : (
                      <p className="px-4 py-3 text-sm text-muted-foreground">{c.state === "away" ? "No work assigned today." : `Unassigned — ${c.reason ?? "no suitable work"}`}</p>
                    )}
                    {mine.length && c.state === "partial" ? <p className="border-t px-4 py-2 text-xs text-muted-foreground">{c.hours - c.assigned_hours} hours free — {c.reason}</p> : null}
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </>
  );
}

function AssignmentRow({ a, canEdit }: { a: Assignment; canEdit: boolean }) {
  const { data, ws, act } = useWorkspace();
  const task = data.tasks.find((t) => t.id === a.task_id);
  const project = data.projects.find((p) => p.id === a.project_id);
  const [open, setOpen] = useState(false);
  const [to, setTo] = useState("");
  const [reason, setReason] = useState("");
  const teamId = data.members.find((m) => m.id === a.member_id)?.team_id;
  const others = data.members.filter((m) => m.team_id === teamId && m.id !== a.member_id && m.active);
  return (
    <li className="px-4 py-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <Link to="/w/$ws/projects/$projectId" params={{ ws, projectId: a.project_id }} className="font-medium text-primary underline-offset-2 hover:underline">
          {projectLabel(project)}
        </Link>
        <Pill tone={project?.type === "client" ? "info" : "neutral"}>{project?.type === "client" ? "Client" : project?.generated ? "New internal project" : "Internal"}</Pill>
        {task ? <Pill tone={STATUS_TONE[task.status] ?? "neutral"}>{TASK_STATUS_LABEL[task.status]}</Pill> : null}
        {a.source === "manual" ? <Pill tone="warning">Adjusted by lead</Pill> : null}
      </div>
      <p className="mt-1.5 font-medium">{a.action}</p>
      <dl className="mt-1.5 grid gap-x-6 gap-y-1 text-muted-foreground sm:grid-cols-2">
        <div><dt className="inline font-medium text-foreground">Done when: </dt><dd className="inline">{a.definition_of_done}</dd></div>
        <div><dt className="inline font-medium text-foreground">Effort: </dt><dd className="inline">{a.effort_hours} hours · due {fmtTime(a.due_time)}</dd></div>
        <div><dt className="inline font-medium text-foreground">Why: </dt><dd className="inline">{a.reason}</dd></div>
        <div><dt className="inline font-medium text-foreground">Depends on: </dt><dd className="inline">{a.dependencies_note ?? "Nothing — ready to start"}</dd></div>
      </dl>
      <div className="mt-2 flex flex-wrap gap-3 text-xs">
        <Link to="/w/$ws/updates" params={{ ws }} search={{ ...(teamId ? { team: teamId } : {}), task: a.task_id }} className="font-medium text-primary underline underline-offset-2">
          Update this task
        </Link>
        {canEdit ? (
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger className="font-medium text-primary underline underline-offset-2">Move to another member</DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Move this assignment</DialogTitle>
              </DialogHeader>
              <Field label="Give it to">
                <Pick label="Choose a member" value={to} onChange={setTo} options={others.map((m) => ({ value: m.id, label: `${m.full_name} · ${m.skills.join(", ")}` }))} />
              </Field>
              <Field label="Reason" hint="Saved in the change history. The planner will not undo this.">
                <Input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} />
              </Field>
              <DialogFooter>
                <Button
                  disabled={!to || reason.trim().length < 3}
                  onClick={async () => {
                    const r = await act("assignment.reassign", { assignment_id: a.id, member_id: to, reason });
                    if (r.ok) setOpen(false);
                  }}
                >
                  Move assignment
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        ) : null}
      </div>
    </li>
  );
}
