import { createFileRoute } from "@tanstack/react-router";
import { Empty, PageHeader, Panel, Pill, STATUS_TONE } from "@/components/workdesk/ui";
import { hasRole } from "@/lib/domain/selectors";
import { fmtDateTime, fmtTime } from "@/lib/domain/time";
import { useWorkspace } from "@/lib/workspace/context";

export const Route = createFileRoute("/w/$ws/settings")({ component: SettingsPage });

function SettingsPage() {
  const { data, viewer } = useWorkspace();
  if (!hasRole(viewer, "founder", "hr")) return <Empty title="Settings are for the founder and HR" />;
  const c = data.company;
  const rules: [string, string][] = [
    ["Company timezone", c.timezone],
    ["Daily planning time", fmtTime(c.planning_time)],
    ["Reporting deadline", fmtTime(c.report_deadline)],
    ["Reminder interval", `${c.reminder_interval_min} minutes, until ${fmtTime(c.work_end_time)}`],
    ["Incident acknowledgement window", `${c.ack_window_min} minutes, then the backup contact`],
    ["Founder escalation", `${c.founder_escalation_min} minutes`],
    ["Deadline risk warning", `${c.deadline_risk_days} days before a due date`],
    ["Founder summary", fmtTime(c.summary_time)],
    ["Company focus areas", c.focus_areas.join(", ")],
  ];
  return (
    <>
      <PageHeader title="Settings" sub="Automation rules and the real state of each connection." />
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Connections">
          <ul className="space-y-3 text-sm">
            {data.integrations.map((i) => (
              <li key={i.key}>
                <span className="font-medium">{i.label}</span>{" "}
                <Pill tone={STATUS_TONE[i.state] ?? "neutral"}>{i.state === "connected" ? "Connected" : i.state === "demo" ? "Demo" : "Not configured"}</Pill>
                <p className="text-muted-foreground">{i.detail}</p>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Automation rules">
          <dl className="space-y-2 text-sm">
            {rules.map(([k, v]) => (
              <div key={k} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-3">
                <dt className="text-muted-foreground">{k}</dt>
                <dd className="font-medium">{v}</dd>
              </div>
            ))}
          </dl>
        </Panel>
        <Panel title="Change history" className="lg:col-span-2">
          {data.audit.length ? (
            <ul className="space-y-1.5 text-sm">
              {data.audit.slice(0, 40).map((a) => (
                <li key={a.id}>
                  <span className="text-muted-foreground">{fmtDateTime(a.created_at)} · {a.actor_name}</span> — {a.action}{a.detail ? `: ${a.detail}` : ""}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">No changes recorded yet.</p>
          )}
        </Panel>
      </div>
    </>
  );
}
