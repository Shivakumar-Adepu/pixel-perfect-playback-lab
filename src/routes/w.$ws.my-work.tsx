import { createFileRoute, Link } from "@tanstack/react-router";
import { Empty, PageHeader, Pill, STATUS_TONE } from "@/components/workdesk/ui";
import { projectLabel } from "@/lib/domain/selectors";
import { fmtDate, fmtTime } from "@/lib/domain/time";
import { TASK_STATUS_LABEL } from "@/lib/domain/types";
import { useWorkspace } from "@/lib/workspace/context";

export const Route = createFileRoute("/w/$ws/my-work")({ component: MyWork });

function MyWork() {
  const { data, viewer, today, ws } = useWorkspace();
  const me = viewer.member_id;
  const todays = data.assignments.filter((a) => a.member_id === me && a.plan_date === today && a.status === "active");
  const ids = new Set(todays.map((a) => a.task_id));
  const carried = data.tasks.filter((t) => t.assignee_member_id === me && !ids.has(t.id) && t.status !== "done");
  const teamId = data.members.find((m) => m.id === me)?.team_id ?? undefined;
  if (!me) return <Empty title="Your account is not linked to a team member yet">Ask HR to add your work email in Teams and attendance.</Empty>;
  return (
    <>
      <PageHeader title="My Work" sub={`${fmtDate(today)} · ${viewer.name}`} />
      <h2 className="mb-2 text-sm font-semibold">Assigned to me today</h2>
      {todays.length ? (
        <ul className="space-y-3">
          {todays.map((a) => {
            const task = data.tasks.find((t) => t.id === a.task_id);
            return (
              <li key={a.id} className="rounded-lg border bg-card p-4 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <Link to="/w/$ws/projects/$projectId" params={{ ws, projectId: a.project_id }} className="font-medium text-primary underline-offset-2 hover:underline">
                    {projectLabel(data.projects.find((p) => p.id === a.project_id))}
                  </Link>
                  {task ? <Pill tone={STATUS_TONE[task.status] ?? "neutral"}>{TASK_STATUS_LABEL[task.status]}</Pill> : null}
                </div>
                <p className="mt-1.5 text-base font-medium">{a.action}</p>
                <p className="mt-1 text-muted-foreground"><span className="font-medium text-foreground">Expected output: </span>{a.definition_of_done}</p>
                <p className="mt-1 text-muted-foreground"><span className="font-medium text-foreground">Effort and deadline: </span>{a.effort_hours} hours · due {fmtTime(a.due_time)} today</p>
                <p className="mt-1 text-muted-foreground"><span className="font-medium text-foreground">Depends on: </span>{a.dependencies_note ?? "Nothing — ready to start"}</p>
                <p className="mt-1 text-muted-foreground"><span className="font-medium text-foreground">Why you: </span>{a.reason}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link to="/w/$ws/updates" params={{ ws }} search={{ ...(teamId ? { team: teamId } : {}), task: a.task_id }} className="rounded-md bg-primary px-3 py-1.5 font-medium text-primary-foreground">
                    Add progress or ask for help
                  </Link>
                  <Link to="/w/$ws/projects/$projectId" params={{ ws, projectId: a.project_id }} search={{ tab: "submissions", task: a.task_id }} className="rounded-md border px-3 py-1.5 font-medium hover:bg-accent">
                    Upload files or code
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <Empty title="Nothing assigned to you today">If you are in office, ask your lead to rerun allocation from Unassigned members.</Empty>
      )}
      {carried.length ? (
        <>
          <h2 className="mt-6 mb-2 text-sm font-semibold">My other open tasks</h2>
          <ul className="divide-y rounded-lg border bg-card text-sm">
            {carried.map((t) => (
              <li key={t.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-2.5">
                <div className="min-w-0">
                  <p className="truncate font-medium">{t.title}</p>
                  <p className="truncate text-muted-foreground">{projectLabel(data.projects.find((p) => p.id === t.project_id))}{t.next_step ? ` · next: ${t.next_step}` : ""}</p>
                </div>
                <Pill tone={STATUS_TONE[t.status] ?? "neutral"}>{TASK_STATUS_LABEL[t.status]}</Pill>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </>
  );
}
