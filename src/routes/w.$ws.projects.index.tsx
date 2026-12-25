import { createFileRoute, Link } from "@tanstack/react-router";
import { Empty, PageHeader, Pill, STATUS_TONE } from "@/components/workdesk/ui";
import { hasRole, LIVE_LABEL, memberName, projectHealth, projectLabel, teamName } from "@/lib/domain/selectors";
import { fmtDate } from "@/lib/domain/time";
import { cn } from "@/lib/utils";
import { useWorkspace } from "@/lib/workspace/context";

export const Route = createFileRoute("/w/$ws/projects/")({
  validateSearch: (s: Record<string, unknown>): { type?: string; status?: string } => ({
    ...(typeof s["type"] === "string" ? { type: s["type"] } : {}),
    ...(typeof s["status"] === "string" ? { status: s["status"] } : {}),
  }),
  component: ProjectsPage,
});

const FILTERS = [
  { label: "All", search: {} },
  { label: "Client", search: { type: "client" } },
  { label: "Internal portfolio", search: { type: "internal" } },
  { label: "Blocked or paused", search: { status: "stalled" } },
  { label: "Completed and archived", search: { status: "closed" } },
];

function ProjectsPage() {
  const { data, ws, viewer } = useWorkspace();
  const search = Route.useSearch();
  const rows = data.projects.filter(
    (p) =>
      (!search.type || p.type === search.type) &&
      (search.status === "stalled" ? p.status === "blocked" || p.status === "paused" : search.status === "closed" ? p.status === "completed" || p.status === "archived" : search.type || search.status ? true : p.status !== "archived"),
  );
  return (
    <>
      <PageHeader
        title="Projects"
        sub="Client work and the internal project portfolio."
        actions={hasRole(viewer, "founder", "hr") ? <Link to="/w/$ws/intake" params={{ ws }} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">New project</Link> : null}
      />
      <nav aria-label="Filter projects" className="mb-4 flex gap-1 overflow-x-auto">
        {FILTERS.map((f) => {
          const on = (f.search.type ?? "") === (search.type ?? "") && (f.search.status ?? "") === (search.status ?? "");
          return (
            <Link key={f.label} to="/w/$ws/projects" params={{ ws }} search={f.search} className={cn("rounded-md border px-3 py-1.5 text-sm font-medium whitespace-nowrap", on ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-accent")}>
              {f.label}
            </Link>
          );
        })}
      </nav>
      {rows.length ? (
        <ul className="grid gap-3 md:grid-cols-2">
          {rows.map((p) => {
            const tasks = data.tasks.filter((t) => t.project_id === p.id);
            const h = projectHealth(data, p.id);
            return (
              <li key={p.id}>
                <Link to="/w/$ws/projects/$projectId" params={{ ws, projectId: p.id }} className="block h-full rounded-lg border bg-card p-4 hover:border-primary">
                  <div className="flex flex-wrap items-center gap-2">
                    <Pill tone={p.type === "client" ? "info" : "neutral"}>{p.type === "client" ? "Client" : p.generated ? "Internal · created by planner" : "Internal"}</Pill>
                    <Pill tone={STATUS_TONE[p.status] ?? "neutral"}>{p.status}</Pill>
                    {h.live !== "not_configured" ? <Pill tone={STATUS_TONE[h.live] ?? "neutral"}>{LIVE_LABEL[h.live]}</Pill> : null}
                  </div>
                  <p className="mt-2 font-semibold">{projectLabel(p)}</p>
                  <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{p.brief}</p>
                  <p className="mt-2 text-xs text-muted-foreground">
                    {teamName(data, p.owning_team_id)} · lead {memberName(data, p.lead_member_id)} · {tasks.filter((t) => t.status === "done").length} of {tasks.length} tasks done
                    {p.due_date ? ` · due ${fmtDate(p.due_date)}` : ""}
                  </p>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <Empty title="No projects match this filter">You only see projects you own, lead or contribute to.</Empty>
      )}
    </>
  );
}
