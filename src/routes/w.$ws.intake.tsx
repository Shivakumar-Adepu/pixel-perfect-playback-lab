import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Empty, Field, PageHeader, Panel, Pick } from "@/components/workdesk/ui";
import { hasRole } from "@/lib/domain/selectors";
import type { Priority, ProjectType } from "@/lib/domain/types";
import { useWorkspace } from "@/lib/workspace/context";

export const Route = createFileRoute("/w/$ws/intake")({ component: IntakePage });

function IntakePage() {
  const { data, viewer, act, ws, mode } = useWorkspace();
  const navigate = useNavigate();
  const [f, setF] = useState({ name: "", client: "", brief: "", deliverables: "", acceptance: "", due: "", repo: "", live: "" });
  const [type, setType] = useState<ProjectType>("client");
  const [priority, setPriority] = useState<Priority>("medium");
  const [team, setTeam] = useState("");
  const [lead, setLead] = useState("");
  const [backup, setBackup] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  if (!hasRole(viewer, "founder", "hr")) return <Empty title="Only HR and the founder can add projects" />;
  const people = data.members.filter((m) => m.team_id === team && m.active).map((m) => ({ value: m.id, label: m.full_name }));
  const owner = data.teams.find((t) => t.id === team);

  async function submit() {
    setBusy(true);
    const r = await act("project.create", {
      type, name: f.name, client_name: type === "client" ? f.client.trim() || null : null, brief: f.brief, deliverables: f.deliverables, acceptance_criteria: f.acceptance,
      priority, due_date: f.due || null, owning_team_id: team, lead_member_id: lead || owner?.lead_member_id || null, backup_member_id: backup || owner?.backup_member_id || null,
      repo_full_name: f.repo.trim() || null, live_url: f.live.trim() || null, attachment_paths: [],
    });
    setBusy(false);
    if (r.ok) void navigate({ to: "/w/$ws/projects", params: { ws } });
  }

  return (
    <>
      <PageHeader title="Client intake" sub="Workdesk reads the brief and proposes milestones and tasks. Anything the client has not decided is flagged for you, not assumed." />
      {mode === "demo" ? <p className="mb-4 rounded-lg border bg-muted px-4 py-3 text-sm">New projects are saved in your company workspace only. The demo keeps its sample projects.</p> : null}
      <Panel>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Project type"><Pick label="Project type" value={type} onChange={(v) => setType(v as ProjectType)} options={[{ value: "client", label: "Client project" }, { value: "internal", label: "Internal project" }]} /></Field>
          <Field label="Priority"><Pick label="Priority" value={priority} onChange={(v) => setPriority(v as Priority)} options={[{ value: "urgent", label: "Urgent" }, { value: "high", label: "High" }, { value: "medium", label: "Medium" }, { value: "low", label: "Low" }]} /></Field>
          {type === "client" ? <Field label="Client name"><Input value={f.client} onChange={set("client")} /></Field> : null}
          <Field label="Project name"><Input value={f.name} onChange={set("name")} /></Field>
          <div className="sm:col-span-2"><Field label="Brief" hint="What the client asked for, in their words where possible."><Textarea rows={5} value={f.brief} onChange={set("brief")} /></Field></div>
          <Field label="Expected deliverables"><Textarea rows={3} value={f.deliverables} onChange={set("deliverables")} /></Field>
          <Field label="Acceptance criteria"><Textarea rows={3} value={f.acceptance} onChange={set("acceptance")} /></Field>
          <Field label="Due date"><Input type="date" value={f.due} onChange={set("due")} /></Field>
          <Field label="Owning team"><Pick label="Owning team" value={team} onChange={(v) => { setTeam(v); setLead(""); setBackup(""); }} options={data.teams.map((t) => ({ value: t.id, label: t.name }))} /></Field>
          <Field label="Responsible lead" hint="Defaults to the team lead."><Pick label="Responsible lead" value={lead} onChange={setLead} options={people} /></Field>
          <Field label="Backup contact" hint="Defaults to the team's backup."><Pick label="Backup contact" value={backup} onChange={setBackup} options={people} /></Field>
          <Field label="GitHub repository (optional)" hint="owner/repository"><Input value={f.repo} onChange={set("repo")} placeholder="koderainfotech/client-site" /></Field>
          <Field label="Live URL (optional)"><Input type="url" value={f.live} onChange={set("live")} placeholder="https://" /></Field>
        </div>
        <p className="mt-4 text-xs text-muted-foreground">Attachments can be added from the project's Submissions tab once it is created, so they are stored privately with the project.</p>
        <Button className="mt-4" disabled={busy || !team || f.name.trim().length < 2 || f.brief.trim().length < 10} onClick={submit}>
          {busy ? "Creating and reading the brief…" : "Create project and generate tasks"}
        </Button>
      </Panel>
    </>
  );
}
