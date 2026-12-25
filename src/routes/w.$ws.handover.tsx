import { createFileRoute } from "@tanstack/react-router";
import { HandoverCard, HandoverForm } from "@/components/workdesk/handover-form";
import { Empty, PageHeader } from "@/components/workdesk/ui";
import { hasRole } from "@/lib/domain/selectors";
import { useWorkspace } from "@/lib/workspace/context";

export const Route = createFileRoute("/w/$ws/handover")({ component: HandoverPage });

function HandoverPage() {
  const { data, viewer } = useWorkspace();
  const canWrite = hasRole(viewer, "founder", "hr", "lead");
  return (
    <>
      <PageHeader title="Next team handover" sub="What the next team needs to continue without asking." actions={canWrite ? <HandoverForm /> : null} />
      {data.handovers.length ? (
        <ul className="space-y-3">{data.handovers.map((h) => <HandoverCard key={h.id} h={h} />)}</ul>
      ) : (
        <Empty title="No handovers yet">A lead prepares a handover when another team continues the project on its next office day.</Empty>
      )}
    </>
  );
}
