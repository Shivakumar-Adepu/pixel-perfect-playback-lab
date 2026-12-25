import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Empty, Field, PageHeader, Pick, pickTeam, Pill, STATUS_TONE, TeamTabs } from "@/components/workdesk/ui";
import { hasRole, memberName, pendingUpdates, planFor, projectLabel } from "@/lib/domain/selectors";
import { fmtDate, fmtDateTime, fmtTime } from "@/lib/domain/time";
import { TASK_STATUS_LABEL, type Assignment, type Role, type TaskStatus } from "@/lib/domain/types";
import { useWorkspace } from "@/lib/workspace/context";

export const Route = createFileRoute("/w/$ws/updates")({
  validateSearch: (s: Record<string, unknown>): { team?: string; task?: string } => ({
    ...(typeof s["team"] === "string" ? { team: s["team"] } : {}),
    ...(typeof s["task"] === "string" ? { task: s["task"] } : {}),
  }),
  component: UpdatesPage,
});

const STATUSES: TaskStatus[] = ["in_progress", "in_review", "done", "blocked", "paused"];
const OWNERS: { value: Role; label: string }[] = [
  { value: "hr", label: "HR — client assets, access, people" },
  { value: "lead", label: "Team lead — technical decision" },
  { value: "founder", label: "Founder — company decision" },
];

function UpdatesPage() {
  const { data, today, viewer, act } = useWorkspace();
  const search = Route.useSearch();
  const team = pickTeam(data, today, viewer.member_id, search.team);
  if (!team) return <Empty title="No teams yet" />;
  const ids = new Set(data.members.filter((m) => m.team_id === team.id).map((m) => m.id));
  const all = data.assignments.filter((a) => a.plan_date === today && a.status === "active" && ids.has(a.member_id));
  const pending = pendingUpdates(data, team.id, today);
  const pendingIds = new Set(pending.map((a) => a.id));
  const report = data.leadReports.find((r) => r.team_id === team.id && r.plan_date === today);
  const isLead = hasRole(viewer, "founder", "hr") || team.lead_member_id === viewer.member_id;
  const visible = isLead ? all : all.filter((a) => a.member_id === viewer.member_id);
  const sorted = [...visible].sort((a, b) => Number(pendingIds.has(b.id)) - Number(pendingIds.has(a.id)));
  const blockers = data.blockers.filter((b) => b.status === "open" && all.some((a) => a.task_id === b.task_id));

  return (
    <>
      <PageHeader
        title="Updates"
        sub={`${fmtDate(today)} · ${team.name} · report due by ${fmtTime(data.company.report_deadline)}`}
        actions={
          isLead && planFor(data, team.id, today) && !report ? (
            <Button onClick={() => void act("report.submit", { team_id: team.id })}>Submit daily report</Button>
          ) : null
        }
      />
      <TeamTabs current={team.id} to="/w/$ws/updates" />
      <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
        <Pill tone={report ? "success" : "warning"}>{report ? `Lead report submitted ${fmtDateTime(report.submitted_at)}` : "Lead report: update pending"}</Pill>
        <span className="text-muted-foreground">
          {pending.length} of {all.length} assignments still need an update. “Update pending” only means no report yet — it does not mean the work was not done.
        </span>
      </div>
      {sorted.length ? (
        <ul className="space-y-3">
          {sorted.map((a) => (
            <UpdateCard key={a.id} a={a} pending={pendingIds.has(a.id)} focus={search.task === a.task_id} />
          ))}
        </ul>
      ) : (
        <Empty title="No assignments to update today">Updates open once today's plan is issued for this team.</Empty>
      )}
      {blockers.length ? (
        <section className="mt-6">
          <h2 className="mb-2 text-sm font-semibold">Open blockers</h2>
          <ul className="space-y-2">
            {blockers.map((b) => (
              <BlockerRow key={b.id} id={b.id} />
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}

function BlockerRow({ id }: { id: string }) {
  const { data, viewer, act } = useWorkspace();
  const b = data.blockers.find((x) => x.id === id);
  const [text, setText] = useState("");
  if (!b) return null;
  const canClear = hasRole(viewer, "founder", "hr") || viewer.member_id === b.owner_member_id || viewer.roles.includes(b.owner_role);
  return (
    <li className="rounded-lg border bg-card p-4 text-sm">
      <p className="font-medium">{data.tasks.find((t) => t.id === b.task_id)?.title}</p>
      <p className="mt-1 text-muted-foreground">
        {b.description} · waiting on {memberName(data, b.owner_member_id)} ({b.owner_role.toUpperCase()}) since {fmtDateTime(b.created_at)}
      </p>
      {canClear ? (
        <div className="mt-2 grid grid-cols-[minmax(0,1fr)_auto] gap-2">
          <Input aria-label="How was it resolved" placeholder="How was it resolved?" value={text} onChange={(e) => setText(e.target.value)} />
          <Button variant="outline" disabled={text.trim().length < 3} onClick={() => void act("blocker.clear", { blocker_id: b.id, resolution: text })}>
            Clear blocker
          </Button>
        </div>
      ) : null}
    </li>
  );
}

function UpdateCard({ a, pending, focus }: { a: Assignment; pending: boolean; focus: boolean }) {
  const { data, today, act } = useWorkspace();
  const task = data.tasks.find((t) => t.id === a.task_id);
  const last = data.updates.find((u) => u.task_id === a.task_id && u.plan_date === today);
  const [open, setOpen] = useState(focus);
  const [status, setStatus] = useState<TaskStatus>(last?.new_status ?? "in_progress");
  const [output, setOutput] = useState(last?.completed_output ?? "");
  const [evidence, setEvidence] = useState(last?.evidence_url ?? "");
  const [remaining, setRemaining] = useState(last?.remaining ?? "");
  const [next, setNext] = useState(last?.next_step ?? task?.next_step ?? "");
  const [blocker, setBlocker] = useState("");
  const [owner, setOwner] = useState<Role>("hr");
  const [saving, setSaving] = useState(false);
  const ref = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (focus) ref.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [focus]);
  if (!task) return null;

  async function save() {
    setSaving(true);
    const r = await act("task.update", {
      task_id: a.task_id,
      status,
      completed_output: output.trim() || null,
      evidence_url: evidence.trim() || null,
      evidence_path: null,
      remaining: status === "done" ? null : remaining.trim() || null,
      next_step: status === "done" ? null : next.trim() || null,
      blocker_description: status === "blocked" ? blocker.trim() || null : null,
      blocker_owner_role: status === "blocked" ? owner : null,
    });
    setSaving(false);
    if (r.ok) setOpen(false);
  }

  return (
    <li ref={ref} className={`scroll-mt-20 rounded-lg border bg-card ${focus ? "border-primary" : ""}`}>
      <button type="button" className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 text-left" onClick={() => setOpen(!open)} aria-expanded={open}>
        <div className="min-w-0 text-sm">
          <p className="truncate font-semibold">{memberName(data, a.member_id)} · {task.title}</p>
          <p className="truncate text-muted-foreground">{projectLabel(data.projects.find((p) => p.id === a.project_id))}</p>
        </div>
        <Pill tone={pending ? "warning" : (STATUS_TONE[task.status] ?? "neutral")}>{pending ? "Update pending" : TASK_STATUS_LABEL[task.status]}</Pill>
      </button>
      {!open && last ? (
        <p className="border-t px-4 py-2 text-sm text-muted-foreground">
          {last.submitted_by_name}, {fmtDateTime(last.created_at)}: {last.completed_output ?? last.remaining ?? TASK_STATUS_LABEL[last.new_status]}
        </p>
      ) : null}
      {open ? (
        <div className="space-y-3 border-t p-4">
          <p className="text-sm text-muted-foreground"><span className="font-medium text-foreground">Done when: </span>{a.definition_of_done}</p>
          <Field label="Status">
            <Pick label="Status" value={status} onChange={(v) => setStatus(v as TaskStatus)} options={STATUSES.map((s) => ({ value: s, label: TASK_STATUS_LABEL[s] }))} />
          </Field>
          <Field label="Completed output">
            <Textarea rows={2} value={output} onChange={(e) => setOutput(e.target.value)} placeholder="What is finished and can be seen?" />
          </Field>
          <Field label="Evidence link" hint="Pull request, preview link, design file or document.">
            <Input type="url" inputMode="url" value={evidence} onChange={(e) => setEvidence(e.target.value)} placeholder="https://" />
          </Field>
          {status !== "done" ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Remaining work">
                <Textarea rows={2} value={remaining} onChange={(e) => setRemaining(e.target.value)} />
              </Field>
              <Field label="Exact next step" hint="Shown in this member's plan on the next office day.">
                <Textarea rows={2} value={next} onChange={(e) => setNext(e.target.value)} />
              </Field>
            </div>
          ) : null}
          {status === "blocked" ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="What is blocking this?">
                <Textarea rows={2} value={blocker} onChange={(e) => setBlocker(e.target.value)} />
              </Field>
              <Field label="Who can clear it?">
                <Pick label="Blocker owner" value={owner} onChange={(v) => setOwner(v as Role)} options={OWNERS} />
              </Field>
            </div>
          ) : null}
          <Button onClick={save} disabled={saving || (status === "blocked" && blocker.trim().length < 3)} className="w-full sm:w-auto">
            {saving ? "Saving…" : "Save update"}
          </Button>
        </div>
      ) : null}
    </li>
  );
}
