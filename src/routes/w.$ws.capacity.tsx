import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { teamSearch } from "@/components/workdesk/search";
import { Empty, PageHeader, Panel, pickTeam, Pill, STATUS_TONE, TeamTabs } from "@/components/workdesk/ui";
import { capacityCounts, hasRole, planFor, teamCapacity } from "@/lib/domain/selectors";
import { fmtDate, isWorkingDay } from "@/lib/domain/time";
import { useWorkspace } from "@/lib/workspace/context";

export const Route = createFileRoute("/w/$ws/capacity")({ validateSearch: teamSearch, component: CapacityPage });

const GROUPS = [
  { state: "unassigned", title: "Unassigned" },
  { state: "partial", title: "Partially assigned" },
  { state: "full", title: "Fully assigned" },
  { state: "away", title: "Absent or on leave" },
] as const;

function CapacityPage() {
  const { data, today, viewer, act } = useWorkspace();
  const search = Route.useSearch();
  const team = pickTeam(data, today, viewer.member_id, search.team);
  const [busy, setBusy] = useState(false);
  if (!team) return <Empty title="No teams yet" />;
  const caps = teamCapacity(data, team.id, today);
  const c = capacityCounts(caps);
  const free = caps.filter((x) => x.state === "unassigned" || x.state === "partial");
  const canPlan = hasRole(viewer, "founder", "hr") || team.lead_member_id === viewer.member_id;
  const working = isWorkingDay(team, today, data.holidays);
  return (
    <>
      <PageHeader
        title="Unassigned members"
        sub={`${fmtDate(today)} · ${team.name}`}
        actions={
          canPlan && working && free.length && planFor(data, team.id, today) ? (
            <Button disabled={busy} onClick={async () => { setBusy(true); await act("plan.refresh", { team_id: team.id, member_ids: free.map((f) => f.member_id) }); setBusy(false); }}>
              Rerun allocation for these {free.length} members only
            </Button>
          ) : null
        }
      />
      <TeamTabs current={team.id} to="/w/$ws/capacity" />
      {!working ? <p className="mb-4 rounded-lg border bg-muted px-4 py-3 text-sm">{team.name} is not in office today, so nobody is expected to be assigned.</p> : null}
      <p className="mb-4 text-lg font-semibold">
        {c.present} present · {c.assigned} assigned · {c.unassigned + c.partial} available
        <span className="ml-2 text-sm font-normal text-muted-foreground">
          {c.scheduled} scheduled · {c.confirmed} confirmed present · {c.away} absent · {c.full} fully assigned · {c.partial} partially assigned · {c.unassigned} unassigned
        </span>
      </p>
      <div className="grid gap-4 lg:grid-cols-2">
        {GROUPS.map((g) => {
          const rows = caps.filter((x) => x.state === g.state);
          return (
            <Panel key={g.state} title={`${g.title} (${rows.length})`}>
              {rows.length ? (
                <ul className="space-y-3 text-sm">
                  {rows.map((r) => {
                    const m = data.members.find((x) => x.id === r.member_id);
                    return (
                      <li key={r.member_id}>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium">{m?.full_name}</span>
                          <Pill tone={STATUS_TONE[r.availability] ?? "neutral"}>{r.availability === "scheduled" ? "Scheduled, not confirmed" : r.availability === "present" ? "Confirmed present" : r.availability}</Pill>
                          {r.state !== "away" ? <span className="text-muted-foreground">{r.assigned_hours} of {r.hours} hours</span> : null}
                        </div>
                        <p className="text-muted-foreground">{m?.skills.join(", ") || "No skills recorded"}{r.reason ? ` — ${r.reason}` : ""}</p>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">Nobody in this group.</p>
              )}
            </Panel>
          );
        })}
      </div>
    </>
  );
}
