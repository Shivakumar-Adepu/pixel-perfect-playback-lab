import { createFileRoute } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Empty, PageHeader, Panel, RecordLink } from "@/components/workdesk/ui";
import { hasRole } from "@/lib/domain/selectors";
import { fmtDate, fmtDateTime, fmtTime } from "@/lib/domain/time";
import type { FounderSummary, SummaryItem } from "@/lib/domain/types";
import { useWorkspace } from "@/lib/workspace/context";

export const Route = createFileRoute("/w/$ws/summary")({ component: SummaryPage });

const SECTIONS: { key: keyof Pick<FounderSummary, "delivered" | "deadlines_at_risk" | "blocked" | "pending_reports" | "open_incidents" | "decisions_needed">; title: string; none: string }[] = [
  { key: "delivered", title: "Delivered today, with evidence", none: "No completed output was reported today." },
  { key: "deadlines_at_risk", title: "Client deadlines at risk", none: "No client deadline is at risk." },
  { key: "blocked", title: "Blocked items", none: "Nothing is blocked." },
  { key: "pending_reports", title: "Lead reports pending", none: "Every team in office has reported." },
  { key: "open_incidents", title: "Open production incidents", none: "No open incidents." },
  { key: "decisions_needed", title: "Decisions needed from you", none: "No decisions are waiting." },
];

function SummaryPage() {
  const { data, viewer, act } = useWorkspace();
  if (!hasRole(viewer, "founder", "hr")) return <Empty title="The founder summary is for the founder and HR" />;
  const s = data.summaries[0];
  return (
    <>
      <PageHeader
        title="Founder daily summary"
        sub={s ? `${fmtDate(s.summary_date)} · generated ${fmtDateTime(s.generated_at)}` : `Generated every working evening at ${fmtTime(data.company.summary_time)}`}
        actions={<Button variant="outline" onClick={() => void act("summary.generate", {})}>Generate now</Button>}
      />
      {!s ? (
        <Empty title="No summary yet for today">It is built from today's updates, deadlines, blockers, reports and incidents.</Empty>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {SECTIONS.map((sec) => {
            const items: SummaryItem[] = s[sec.key];
            return (
              <Panel key={sec.key} title={`${sec.title} (${items.length})`}>
                {items.length ? (
                  <ul className="space-y-2 text-sm">
                    {items.map((it, i) => (
                      <li key={i}>
                        {it.link ? <RecordLink href={it.link} className="underline-offset-2 hover:underline">{it.text}</RecordLink> : it.text}
                        {it.evidence ? <> · <a href={it.evidence} target="_blank" rel="noreferrer" className="text-primary underline underline-offset-2">evidence</a></> : null}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-muted-foreground">{sec.none}</p>
                )}
              </Panel>
            );
          })}
        </div>
      )}
      {data.summaries.length > 1 ? <p className="mt-4 text-sm text-muted-foreground">Earlier summaries: {data.summaries.slice(1, 8).map((x) => fmtDate(x.summary_date)).join(" · ")}</p> : null}
    </>
  );
}
