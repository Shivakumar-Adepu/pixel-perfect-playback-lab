import { createFileRoute } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { IncidentCard } from "@/components/workdesk/incident";
import { Empty, PageHeader, Pill, RecordLink } from "@/components/workdesk/ui";
import { hasRole, memberName } from "@/lib/domain/selectors";
import { fmtDateTime } from "@/lib/domain/time";
import { useWorkspace } from "@/lib/workspace/context";

export const Route = createFileRoute("/w/$ws/alerts")({ component: AlertsPage });

const WA: Record<string, string> = {
  not_sent: "In-app only", queued: "WhatsApp queued", accepted: "WhatsApp accepted by provider", sent: "WhatsApp sent",
  delivered: "WhatsApp delivered", read: "WhatsApp read", failed: "WhatsApp failed",
};

function AlertsPage() {
  const { data, viewer, act } = useWorkspace();
  const staff = hasRole(viewer, "founder", "hr");
  const incidents = data.incidents.filter((i) => i.status !== "recovered");
  const unread = data.notifications.some((n) => !n.read_at);
  return (
    <>
      <PageHeader
        title="Alerts"
        sub="Live project incidents and messages sent to you."
        actions={unread ? <Button variant="outline" onClick={() => void act("notification.read", { notification_id: null })}>Mark all as read</Button> : null}
      />
      <h2 className="mb-2 text-sm font-semibold">Open incidents ({incidents.length})</h2>
      {incidents.length ? (
        <ul className="space-y-3">{incidents.map((i) => <IncidentCard key={i.id} id={i.id} />)}</ul>
      ) : (
        <Empty title="No open incidents">Deployment failures and live checks that fail appear here.</Empty>
      )}
      <h2 className="mt-6 mb-2 text-sm font-semibold">Notifications</h2>
      {data.notifications.length ? (
        <ul className="divide-y rounded-lg border bg-card">
          {data.notifications.slice(0, 60).map((n) => (
            <li key={n.id} className={`px-4 py-3 text-sm ${n.read_at ? "" : "bg-accent/40"}`}>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{n.title}</span>
                <Pill tone={n.wa_status === "failed" ? "danger" : n.wa_status === "delivered" || n.wa_status === "read" ? "success" : "neutral"}>{WA[n.wa_status]}</Pill>
              </div>
              <p className="mt-1 whitespace-pre-line text-muted-foreground">{n.body}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {fmtDateTime(n.created_at)} · to {memberName(data, n.recipient_member_id)}
                {staff && n.wa_error ? ` · ${n.wa_error}` : ""}
              </p>
              {n.link ? <RecordLink href={n.link} className="mt-1 inline-block text-xs font-medium text-primary underline underline-offset-2">Open</RecordLink> : null}
            </li>
          ))}
        </ul>
      ) : (
        <Empty title="No notifications yet" />
      )}
    </>
  );
}
