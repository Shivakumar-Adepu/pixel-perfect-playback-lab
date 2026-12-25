import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { hasRole, memberName, projectLabel } from "@/lib/domain/selectors";
import { fmtDateTime } from "@/lib/domain/time";
import { useWorkspace } from "@/lib/workspace/context";
import { Pick, Pill, STATUS_TONE } from "./ui";

const KIND = { deployment: "Deployment failed", uptime: "Site not responding", function: "Live feature failing" };

export function IncidentCard({ id }: { id: string }) {
  const { data, ws, viewer, act } = useWorkspace();
  const i = data.incidents.find((x) => x.id === id);
  const [owner, setOwner] = useState("");
  const [note, setNote] = useState("");
  if (!i) return null;
  const project = data.projects.find((p) => p.id === i.project_id);
  const canAck = hasRole(viewer, "founder", "hr") || project?.lead_member_id === viewer.member_id || project?.backup_member_id === viewer.member_id;
  const team = data.members.filter((m) => m.team_id === project?.owning_team_id && m.active);
  return (
    <li className="rounded-lg border bg-card p-4 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <Pill tone={STATUS_TONE[i.status] ?? "neutral"}>{i.status === "open" ? "Open" : i.status === "acknowledged" ? "Acknowledged" : "Recovered"}</Pill>
        <Pill>{KIND[i.kind]}</Pill>
        <Pill>{i.environment}</Pill>
      </div>
      <p className="mt-2 font-semibold">
        <Link to="/w/$ws/projects/$projectId" params={{ ws, projectId: i.project_id }} search={{ tab: "incidents" }} className="underline-offset-2 hover:underline">
          {projectLabel(project)}: {i.title}
        </Link>
      </p>
      {i.detail ? <p className="mt-1 text-muted-foreground">{i.detail}</p> : null}
      <p className="mt-1 text-xs text-muted-foreground">
        Detected {fmtDateTime(i.first_seen_at)} · last seen {fmtDateTime(i.last_seen_at)} · {i.occurrences} occurrence{i.occurrences === 1 ? "" : "s"} · last known good {fmtDateTime(i.last_ok_at)}
        {i.recovered_at ? ` · recovered ${fmtDateTime(i.recovered_at)}` : ""}
      </p>
      <p className="mt-1 text-xs text-muted-foreground">
        {i.acknowledged_at ? `Acknowledged by ${i.acknowledged_by_name ?? ""} ${fmtDateTime(i.acknowledged_at)}` : "Not acknowledged yet"} · owner: {memberName(data, i.owner_member_id)}
      </p>
      {i.notes.length ? (
        <ul className="mt-2 space-y-1 border-l-2 pl-3 text-xs text-muted-foreground">
          {i.notes.map((n) => <li key={n.at}>{fmtDateTime(n.at)} · {n.by}: {n.text}</li>)}
        </ul>
      ) : null}
      {canAck && i.status !== "recovered" ? (
        <div className="mt-3 grid gap-2 sm:grid-cols-[minmax(0,14rem)_auto_minmax(0,1fr)_auto]">
          <Pick label="Incident owner" value={owner} onChange={setOwner} options={team.map((m) => ({ value: m.id, label: m.full_name }))} />
          <Button variant={i.status === "open" ? "default" : "outline"} onClick={() => void act("incident.ack", { incident_id: i.id, owner_member_id: owner || null })}>
            {i.status === "open" ? "Acknowledge" : "Set owner"}
          </Button>
          <Input aria-label="Incident note" placeholder="Add a note" value={note} onChange={(e) => setNote(e.target.value)} />
          <Button variant="outline" disabled={note.trim().length < 2} onClick={async () => { const r = await act("incident.note", { incident_id: i.id, text: note }); if (r.ok) setNote(""); }}>
            Add note
          </Button>
        </div>
      ) : null}
    </li>
  );
}
