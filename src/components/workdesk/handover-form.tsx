import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { hasRole, memberName, projectLabel, teamName } from "@/lib/domain/selectors";
import { fmtDateTime } from "@/lib/domain/time";
import type { Handover } from "@/lib/domain/types";
import { useWorkspace } from "@/lib/workspace/context";
import { Field, Pick, Pill } from "./ui";

export function HandoverForm({ projectId }: { projectId?: string }) {
  const { data, act } = useWorkspace();
  const [open, setOpen] = useState(false);
  const [project, setProject] = useState(projectId ?? "");
  const [team, setTeam] = useState("");
  const [f, setF] = useState({ version: "", commit: "", demo: "", done: "", issue: "", next: "", person: "" });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const p = data.projects.find((x) => x.id === project);
  const lastPr = data.tasks.filter((t) => t.project_id === project && t.pr_url).sort((a, b) => b.updated_at.localeCompare(a.updated_at))[0];
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>Prepare a handover</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Prepare a handover</DialogTitle>
        </DialogHeader>
        {!projectId ? (
          <Field label="Project">
            <Pick label="Choose a project" value={project} onChange={setProject} options={data.projects.filter((x) => x.status === "active").map((x) => ({ value: x.id, label: projectLabel(x) }))} />
          </Field>
        ) : null}
        <Field label="Receiving team">
          <Pick label="Choose a team" value={team} onChange={setTeam} options={data.teams.filter((t) => t.id !== p?.owning_team_id).map((t) => ({ value: t.id, label: t.name }))} />
        </Field>
        <Field label="Last working version"><Input value={f.version} onChange={set("version")} placeholder="e.g. preview build from PR #12" /></Field>
        <Field label="Latest commit or PR" {...(lastPr?.pr_url ? { hint: `Latest PR on record: ${lastPr.pr_url}` } : {})}><Input value={f.commit} onChange={set("commit")} /></Field>
        <Field label="Demo link"><Input type="url" value={f.demo} onChange={set("demo")} placeholder="https://" /></Field>
        <Field label="Completed work"><Textarea rows={2} value={f.done} onChange={set("done")} /></Field>
        <Field label="Pending issue"><Textarea rows={2} value={f.issue} onChange={set("issue")} /></Field>
        <Field label="Exact next step"><Textarea rows={2} value={f.next} onChange={set("next")} /></Field>
        <Field label="Responsible person">
          <Pick label="Choose a person" value={f.person} onChange={(v) => setF({ ...f, person: v })} options={data.members.filter((m) => m.team_id === team && m.active).map((m) => ({ value: m.id, label: m.full_name }))} />
        </Field>
        <DialogFooter>
          <Button
            disabled={!project || !team || f.version.trim().length < 3 || f.done.trim().length < 3 || f.next.trim().length < 3}
            onClick={async () => {
              const r = await act("handover.save", {
                project_id: project, to_team_id: team, last_working_version: f.version, commit_ref: f.commit.trim() || null, demo_link: f.demo.trim() || null,
                completed_work: f.done, pending_issue: f.issue.trim() || null, next_step: f.next, responsible_member_id: f.person || null,
              });
              if (r.ok) setOpen(false);
            }}
          >
            Save handover
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function HandoverCard({ h }: { h: Handover }) {
  const { data, ws, viewer, act } = useWorkspace();
  const toTeam = data.teams.find((t) => t.id === h.to_team_id);
  const canAck = hasRole(viewer, "founder", "hr") || toTeam?.lead_member_id === viewer.member_id || data.members.find((m) => m.id === viewer.member_id)?.team_id === h.to_team_id;
  const rows: [string, string | null][] = [
    ["Last working version", h.last_working_version],
    ["Latest commit or PR", h.commit_ref],
    ["Completed work", h.completed_work],
    ["Pending issue", h.pending_issue],
    ["Exact next step", h.next_step],
    ["Responsible person", memberName(data, h.responsible_member_id)],
  ];
  return (
    <li className="rounded-lg border bg-card p-4 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <Link to="/w/$ws/projects/$projectId" params={{ ws, projectId: h.project_id }} search={{ tab: "handover" }} className="text-base font-semibold underline-offset-2 hover:underline">
          {projectLabel(data.projects.find((p) => p.id === h.project_id))}
        </Link>
        <Pill tone="info">{teamName(data, h.from_team_id)} → {teamName(data, h.to_team_id)}</Pill>
        <Pill tone={h.acknowledged_at ? "success" : "warning"}>{h.acknowledged_at ? `Acknowledged by ${h.acknowledged_by_name ?? ""}, ${fmtDateTime(h.acknowledged_at)}` : "Waiting for acknowledgement"}</Pill>
      </div>
      <dl className="mt-3 grid gap-x-6 gap-y-2 sm:grid-cols-2">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt className="text-xs font-medium text-muted-foreground">{k}</dt>
            <dd>{v || "None recorded"}</dd>
          </div>
        ))}
        <div>
          <dt className="text-xs font-medium text-muted-foreground">Demo link</dt>
          <dd>{h.demo_link ? <a href={h.demo_link} target="_blank" rel="noreferrer" className="break-all text-primary underline underline-offset-2">{h.demo_link}</a> : "None recorded"}</dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-muted-foreground">Prepared</dt>
          <dd>{h.created_by_name}, {fmtDateTime(h.created_at)}</dd>
        </div>
      </dl>
      {canAck && !h.acknowledged_at ? <Button className="mt-3" onClick={() => void act("handover.ack", { handover_id: h.id })}>Acknowledge handover</Button> : null}
    </li>
  );
}

