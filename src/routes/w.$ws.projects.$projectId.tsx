import { createFileRoute, Link } from "@tanstack/react-router";
import { ExternalLink } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { HandoverCard, HandoverForm } from "@/components/workdesk/handover-form";
import { IncidentCard } from "@/components/workdesk/incident";
import { SubmitWork } from "@/components/workdesk/submit-work";
import { Empty, Field, PageHeader, Panel, Pick, Pill, STATUS_TONE } from "@/components/workdesk/ui";
import { hasRole, LIVE_LABEL, memberName, projectHealth, projectLabel, teamName } from "@/lib/domain/selectors";
import { fmtDate, fmtDateTime } from "@/lib/domain/time";
import { TASK_STATUS_LABEL, type Level, type Project, type ProjectStatus } from "@/lib/domain/types";
import { cn } from "@/lib/utils";
import { useWorkspace } from "@/lib/workspace/context";

const TABS = [
  ["overview", "Overview"], ["milestones", "Milestones"], ["tasks", "Tasks"], ["submissions", "Submissions"],
  ["github", "GitHub"], ["preview", "Preview & Live"], ["incidents", "Incidents"], ["handover", "Handover"],
] as const;

export const Route = createFileRoute("/w/$ws/projects/$projectId")({
  validateSearch: (s: Record<string, unknown>): { tab?: string; task?: string } => ({
    ...(typeof s["tab"] === "string" ? { tab: s["tab"] } : {}),
    ...(typeof s["task"] === "string" ? { task: s["task"] } : {}),
  }),
  component: ProjectPage,
});

function ProjectPage() {
  const { data, ws, viewer } = useWorkspace();
  const { projectId } = Route.useParams();
  const search = Route.useSearch();
  const p = data.projects.find((x) => x.id === projectId);
  if (!p) return <Empty title="Project not found">It may not exist, or you may not have access to it.</Empty>;
  const tab = TABS.find(([k]) => k === search.tab)?.[0] ?? "overview";
  const canManage = hasRole(viewer, "founder", "hr") || p.lead_member_id === viewer.member_id || p.backup_member_id === viewer.member_id;
  return (
    <>
      <PageHeader
        title={projectLabel(p)}
        sub={<>{teamName(data, p.owning_team_id)} owns this · lead {memberName(data, p.lead_member_id)} · backup {memberName(data, p.backup_member_id)}{p.due_date ? ` · due ${fmtDate(p.due_date)}` : ""}</>}
      />
      <nav aria-label="Project sections" className="mb-4 flex gap-1 overflow-x-auto border-b">
        {TABS.map(([k, label]) => (
          <Link key={k} to="/w/$ws/projects/$projectId" params={{ ws, projectId }} search={{ tab: k }} className={cn("-mb-px border-b-2 px-3 py-2 text-sm font-medium whitespace-nowrap", k === tab ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground")}>
            {label}
          </Link>
        ))}
      </nav>
      {tab === "overview" ? <Overview p={p} canManage={canManage} /> : null}
      {tab === "milestones" ? <Milestones p={p} /> : null}
      {tab === "tasks" ? <Tasks p={p} canManage={canManage} /> : null}
      {tab === "submissions" ? <Submissions p={p} {...(search.task ? { taskId: search.task } : {})} /> : null}
      {tab === "github" ? <GitHubTab p={p} canManage={canManage} /> : null}
      {tab === "preview" ? <PreviewTab p={p} canManage={canManage} /> : null}
      {tab === "incidents" ? <Incidents p={p} /> : null}
      {tab === "handover" ? <Handovers p={p} canManage={canManage} /> : null}
    </>
  );
}

function Row({ k, children }: { k: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-medium text-muted-foreground">{k}</dt>
      <dd className="whitespace-pre-line">{children || "Not recorded"}</dd>
    </div>
  );
}

function Overview({ p, canManage }: { p: Project; canManage: boolean }) {
  const { data, act } = useWorkspace();
  const [status, setStatus] = useState<ProjectStatus>(p.status);
  const [reason, setReason] = useState("");
  const contributors = data.projectMembers.filter((m) => m.project_id === p.id);
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <Panel title={<span className="flex flex-wrap items-center gap-2">Brief <Pill tone={p.type === "client" ? "info" : "neutral"}>{p.type}</Pill><Pill tone={STATUS_TONE[p.status] ?? "neutral"}>{p.status}</Pill><Pill>{p.priority} priority</Pill></span>}>
        <dl className="space-y-3 text-sm">
          <Row k="Brief">{p.brief}</Row>
          {p.problem ? <Row k="Problem it solves, and why it helps koderainfotech">{p.problem}</Row> : null}
          {p.target_users ? <Row k="Target users">{p.target_users}</Row> : null}
          {p.demo_goal ? <Row k={`First demo${p.demo_date ? ` · target ${fmtDate(p.demo_date)}` : ""}`}>{p.demo_goal}</Row> : null}
          <Row k="Expected deliverables">{p.deliverables}</Row>
          <Row k="Acceptance criteria">{p.acceptance_criteria}</Row>
        </dl>
      </Panel>
      <div className="space-y-4">
        <Panel title={`Decisions missing from the client (${p.missing_decisions.length})`}>
          {p.missing_decisions.length ? (
            <ul className="list-disc space-y-1 pl-5 text-sm">{p.missing_decisions.map((m) => <li key={m}>{m}</li>)}</ul>
          ) : (
            <p className="text-sm text-muted-foreground">Nothing flagged. Workdesk does not treat guesses as confirmed requirements.</p>
          )}
        </Panel>
        <Panel title="Contributors from other teams">
          <p className="text-sm text-muted-foreground">{contributors.length ? contributors.map((c) => memberName(data, c.member_id)).join(", ") : "None."} Contributors can work on tasks but do not become owners.</p>
        </Panel>
        {canManage ? (
          <Panel title="Project state">
            <div className="space-y-2">
              <Pick label="Project state" value={status} onChange={(v) => setStatus(v as ProjectStatus)} options={["active", "blocked", "paused", "completed", "archived"].map((s) => ({ value: s, label: s[0]?.toUpperCase() + s.slice(1) }))} />
              <Input aria-label="Reason for the change" placeholder="Reason for the change" value={reason} onChange={(e) => setReason(e.target.value)} />
              <Button variant="outline" disabled={status === p.status} onClick={() => void act("project.update", { project_id: p.id, status, repo_full_name: p.repo_full_name, base_branch: p.base_branch, live_url: p.live_url, vercel_project_id: p.vercel_project_id, contributor_ids: contributors.map((c) => c.member_id), reason: reason.trim() || null })}>
                Save state
              </Button>
            </div>
          </Panel>
        ) : null}
      </div>
    </div>
  );
}

function Milestones({ p }: { p: Project }) {
  const { data } = useWorkspace();
  const ms = data.milestones.filter((m) => m.project_id === p.id).sort((a, b) => a.position - b.position);
  if (!ms.length) return <Empty title="No milestones yet">They are created from the brief on the Tasks tab.</Empty>;
  return (
    <ul className="space-y-3">
      {ms.map((m) => {
        const tasks = data.tasks.filter((t) => t.milestone_id === m.id);
        const done = tasks.filter((t) => t.status === "done").length;
        return (
          <li key={m.id} className="rounded-lg border bg-card p-4 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold">{m.title}</span>
              <Pill tone={tasks.length && done === tasks.length ? "success" : "info"}>{done} of {tasks.length} tasks done</Pill>
              {m.target_date ? <span className="text-muted-foreground">target {fmtDate(m.target_date)}</span> : null}
            </div>
            <ul className="mt-2 space-y-1 text-muted-foreground">{tasks.map((t) => <li key={t.id}>{TASK_STATUS_LABEL[t.status]} — {t.title}</li>)}</ul>
          </li>
        );
      })}
    </ul>
  );
}

function Tasks({ p, canManage }: { p: Project; canManage: boolean }) {
  const { data, ws, act, mode } = useWorkspace();
  const tasks = data.tasks.filter((t) => t.project_id === p.id).sort((a, b) => a.position - b.position);
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState({ title: "", deliverable: "", check: "", skill: "", effort: "4" });
  const [level, setLevel] = useState<Level>("beginner");
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  return (
    <div className="space-y-4">
      {canManage && mode === "company" ? (
        <Button variant="outline" disabled={busy} onClick={async () => { setBusy(true); await act("project.generate_tasks", { project_id: p.id }); setBusy(false); }}>
          {busy ? "Reading the brief…" : tasks.length ? "Generate more tasks from the brief" : "Generate milestones and tasks from the brief"}
        </Button>
      ) : null}
      {tasks.length ? (
        <ul className="space-y-2">
          {tasks.map((t) => {
            const deps = data.dependencies.filter((d) => d.task_id === t.id).map((d) => data.tasks.find((x) => x.id === d.depends_on_task_id)?.title).filter(Boolean);
            const blocker = data.blockers.find((b) => b.task_id === t.id && b.status === "open");
            return (
              <li key={t.id} className="rounded-lg border bg-card p-4 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{t.title}</span>
                  <Pill tone={STATUS_TONE[t.status] ?? "neutral"}>{TASK_STATUS_LABEL[t.status]}</Pill>
                  <Pill>{t.skill} · {t.min_level}+</Pill>
                </div>
                <p className="mt-1 text-muted-foreground"><span className="font-medium text-foreground">Deliverable: </span>{t.deliverable}</p>
                <p className="text-muted-foreground"><span className="font-medium text-foreground">Acceptance check: </span>{t.acceptance_check}</p>
                <p className="text-muted-foreground">
                  {memberName(data, t.assignee_member_id) === "Not set" ? "Nobody assigned" : `Assigned to ${memberName(data, t.assignee_member_id)}`} · {t.effort_hours} hours estimated, {t.remaining_hours} left
                  {deps.length ? ` · depends on: ${deps.join("; ")}` : " · no dependencies"}
                </p>
                {t.next_step ? <p className="text-muted-foreground"><span className="font-medium text-foreground">Next step: </span>{t.next_step}</p> : null}
                {blocker ? <p className="mt-1 text-destructive">Blocked: {blocker.description} (waiting on {memberName(data, blocker.owner_member_id)})</p> : null}
                <div className="mt-2 flex flex-wrap gap-3 text-xs">
                  {t.pr_url ? <a href={t.pr_url} target="_blank" rel="noreferrer" className="font-medium text-primary underline underline-offset-2">Pull request{t.pr_number ? ` #${t.pr_number}` : ""}</a> : null}
                  {t.evidence_url ? <a href={t.evidence_url} target="_blank" rel="noreferrer" className="font-medium text-primary underline underline-offset-2">Evidence</a> : null}
                  {t.status !== "done" ? <Link to="/w/$ws/projects/$projectId" params={{ ws, projectId: p.id }} search={{ tab: "submissions", task: t.id }} className="font-medium text-primary underline underline-offset-2">Upload work</Link> : null}
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <Empty title="No tasks yet" />
      )}
      {canManage ? (
        <Panel title="Add a task by hand">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Concrete action"><Input value={f.title} onChange={set("title")} /></Field>
            <Field label="Deliverable"><Input value={f.deliverable} onChange={set("deliverable")} /></Field>
            <Field label="Acceptance check"><Input value={f.check} onChange={set("check")} /></Field>
            <Field label="Skill needed" hint="e.g. react, testing, content, general"><Input value={f.skill} onChange={set("skill")} /></Field>
            <Field label="Minimum experience"><Pick label="Minimum experience" value={level} onChange={(v) => setLevel(v as Level)} options={[{ value: "beginner", label: "Beginner" }, { value: "intermediate", label: "Intermediate" }, { value: "senior", label: "Senior" }]} /></Field>
            <Field label="Estimated hours"><Input type="number" min={0.5} step={0.5} value={f.effort} onChange={set("effort")} /></Field>
          </div>
          <Button className="mt-3" variant="outline" disabled={f.title.trim().length < 3 || f.deliverable.trim().length < 3 || f.check.trim().length < 3 || !f.skill.trim()} onClick={async () => {
            const r = await act("task.create", { project_id: p.id, milestone_id: null, title: f.title, deliverable: f.deliverable, acceptance_check: f.check, skill: f.skill.trim().toLowerCase(), min_level: level, effort_hours: Number(f.effort) || 1 });
            if (r.ok) setF({ title: "", deliverable: "", check: "", skill: "", effort: "4" });
          }}>Add task</Button>
        </Panel>
      ) : null}
    </div>
  );
}

function Submissions({ p, taskId }: { p: Project; taskId?: string }) {
  const { data, act, fileLink } = useWorkspace();
  const subs = data.submissions.filter((s) => s.project_id === p.id);
  return (
    <div className="space-y-4">
      <Panel title="Upload work for a task"><SubmitWork project={p} {...(taskId ? { taskId } : {})} /></Panel>
      {subs.length ? (
        <ul className="space-y-2">
          {subs.map((s) => (
            <li key={s.id} className="rounded-lg border bg-card p-4 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">{data.tasks.find((t) => t.id === s.task_id)?.title}</span>
                <Pill tone={STATUS_TONE[s.status] ?? "neutral"}>{s.kind === "file" ? "Saved in project files" : s.status === "pushed" ? "Confirmed on GitHub" : s.status === "saved" ? "Saved, not on GitHub yet" : s.status === "conflict" ? "Conflict — retry needed" : s.status === "failed" ? "GitHub update failed" : "Sending to GitHub"}</Pill>
              </div>
              <p className="mt-1 text-muted-foreground">{memberName(data, s.member_id)} · {fmtDateTime(s.created_at)}{s.commit_message ? ` · “${s.commit_message}”` : ""}</p>
              {s.commit_sha ? (
                <p className="mt-1">Commit <code className="rounded bg-muted px-1">{s.commit_sha.slice(0, 10)}</code> on <code className="rounded bg-muted px-1">{s.branch}</code> by {s.author_name} · {fmtDateTime(s.pushed_at)}{s.pr_url ? <> · <a href={s.pr_url} target="_blank" rel="noreferrer" className="text-primary underline underline-offset-2">Pull request</a></> : null}</p>
              ) : null}
              {s.error ? <p className="mt-1 text-destructive">{s.error}</p> : null}
              <ul className="mt-2 space-y-0.5 font-mono text-xs text-muted-foreground">
                {s.files.map((f) => (
                  <li key={f.path}>
                    {f.action === "delete" ? "deleted  " : "changed  "}
                    {f.storage_path && fileLink ? <button type="button" className="underline" onClick={async () => { const url = await fileLink(f.storage_path ?? ""); if (url) window.open(url, "_blank", "noopener"); }}>{f.path}</button> : f.path}
                  </li>
                ))}
              </ul>
              {s.kind === "code" && s.status !== "pushed" && s.status !== "pushing" ? (
                <Button className="mt-2" size="sm" variant="outline" onClick={() => void act("submission.push", { submission_id: s.id })}>Retry “Update GitHub”</Button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <Empty title="No submissions yet">Uploaded code and deliverables for this project appear here.</Empty>
      )}
    </div>
  );
}

function GitHubTab({ p, canManage }: { p: Project; canManage: boolean }) {
  const { data, act } = useWorkspace();
  const gh = data.integrations.find((i) => i.key === "github");
  const [repo, setRepo] = useState(p.repo_full_name ?? "");
  const [branch, setBranch] = useState(p.base_branch);
  const [picked, setPicked] = useState(() => data.projectMembers.filter((m) => m.project_id === p.id).map((m) => m.member_id));
  const linked = data.tasks.filter((t) => t.project_id === p.id && (t.branch || t.pr_url));
  const outsiders = data.members.filter((m) => m.active && m.team_id && m.team_id !== p.owning_team_id);
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Panel title="Repository connection">
        <dl className="space-y-2 text-sm">
          <Row k="GitHub App"><Pill tone={STATUS_TONE[gh?.state ?? "not_configured"] ?? "neutral"}>{gh?.state === "connected" ? "Connected" : gh?.state === "demo" ? "Demo — not used" : "Not configured"}</Pill> {gh?.detail}</Row>
          <Row k="Repository">{p.repo_full_name}</Row>
          <Row k="Base branch">{p.base_branch}</Row>
          <Row k="Last confirmed sync">{p.repo_last_synced_at ? fmtDateTime(p.repo_last_synced_at) : "No commit or webhook confirmed yet"}</Row>
        </dl>
        {canManage ? (
          <div className="mt-4 space-y-3 border-t pt-4">
            <Field label="Repository" hint="owner/repository — the GitHub App must be installed on it."><Input value={repo} onChange={(e) => setRepo(e.target.value)} /></Field>
            <Field label="Base branch"><Input value={branch} onChange={(e) => setBranch(e.target.value)} /></Field>
            <fieldset className="text-sm">
              <legend className="mb-1 font-medium">Contributors from other teams</legend>
              <div className="grid max-h-40 gap-1 overflow-y-auto sm:grid-cols-2">
                {outsiders.map((m) => (
                  <label key={m.id} className="flex items-center gap-1.5">
                    <Checkbox checked={picked.includes(m.id)} onCheckedChange={(c) => setPicked(c ? [...picked, m.id] : picked.filter((x) => x !== m.id))} />
                    <span className="truncate">{m.full_name}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <Button variant="outline" onClick={() => void act("project.update", { project_id: p.id, status: p.status, repo_full_name: repo.trim() || null, base_branch: branch.trim() || "main", live_url: p.live_url, vercel_project_id: p.vercel_project_id, contributor_ids: picked, reason: null })}>Save connection</Button>
          </div>
        ) : null}
      </Panel>
      <Panel title="Task branches and pull requests">
        {linked.length ? (
          <ul className="space-y-2 text-sm">
            {linked.map((t) => (
              <li key={t.id}>
                <p className="font-medium">{t.title} <Pill tone={STATUS_TONE[t.status] ?? "neutral"}>{TASK_STATUS_LABEL[t.status]}</Pill></p>
                <p className="text-muted-foreground">{t.branch ? <>branch <code className="rounded bg-muted px-1">{t.branch}</code> · </> : null}{t.pr_url ? <a href={t.pr_url} target="_blank" rel="noreferrer" className="text-primary underline underline-offset-2">Pull request{t.pr_number ? ` #${t.pr_number}` : ""}</a> : "no pull request yet"}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">No task has a branch or pull request yet. A branch is created the first time a member uses “Update GitHub” on a task. A merged pull request moves the task to Testing; it is marked Done once its acceptance check is confirmed.</p>
        )}
      </Panel>
    </div>
  );
}

function PreviewTab({ p, canManage }: { p: Project; canManage: boolean }) {
  const { data, act } = useWorkspace();
  const h = projectHealth(data, p.id);
  const [frame, setFrame] = useState<string | null>(null);
  const [live, setLive] = useState(p.live_url ?? "");
  const [vercel, setVercel] = useState(p.vercel_project_id ?? "");
  const [c, setC] = useState({ name: "", url: "", text: "", interval: "15" });
  const [kind, setKind] = useState<"uptime" | "function">("uptime");
  const lastPr = data.tasks.filter((t) => t.project_id === p.id && t.pr_url).sort((a, b) => b.updated_at.localeCompare(a.updated_at))[0];
  const all = data.checks.filter((x) => x.project_id === p.id);
  const DEP: Record<string, string> = { queued: "Deployment queued", building: "Deployment building", succeeded: "Deployment succeeded", failed: "Deployment failed" };
  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-3">
        <Panel title="GitHub status">
          <p className="text-sm">{p.repo_full_name ? <>{p.repo_full_name} · base <code className="rounded bg-muted px-1">{p.base_branch}</code></> : "No repository connected"}</p>
          <p className="mt-1 text-sm text-muted-foreground">Latest commit on record: {h.latest?.commit_sha ? <code className="rounded bg-muted px-1">{h.latest.commit_sha.slice(0, 10)}</code> : "none"}{h.latest?.branch ? ` on ${h.latest.branch}` : ""}</p>
          <p className="mt-1 text-sm text-muted-foreground">Latest pull request: {lastPr?.pr_url ? <a className="text-primary underline" href={lastPr.pr_url} target="_blank" rel="noreferrer">#{lastPr.pr_number ?? ""} {lastPr.title}</a> : "none"}</p>
        </Panel>
        <Panel title="Deployment status">
          {h.latest ? (
            <>
              <Pill tone={STATUS_TONE[h.latest.state] ?? "neutral"}>{DEP[h.latest.state]}</Pill>
              <p className="mt-1 text-sm text-muted-foreground">Latest attempt: {h.latest.environment} · {fmtDateTime(h.latest.updated_at)}</p>
              <p className="mt-1 text-sm text-muted-foreground">Last successful production release: {h.lastProduction ? `${fmtDateTime(h.lastProduction.updated_at)}${h.lastProduction.commit_sha ? ` · ${h.lastProduction.commit_sha.slice(0, 10)}` : ""}` : "none on record"}</p>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">No deployment events received yet. Connect Vercel in Settings and add this project's Vercel project ID below.</p>
          )}
        </Panel>
        <Panel title="Live health">
          <Pill tone={STATUS_TONE[h.live] ?? "neutral"}>{LIVE_LABEL[h.live]}</Pill>
          <p className="mt-1 text-sm text-muted-foreground">{h.checks.length ? `${h.checks.length} check${h.checks.length === 1 ? "" : "s"} running. A failed preview or release does not change this.` : "Add a check below to watch the live site."}</p>
        </Panel>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" disabled={!h.latestPreview?.url} onClick={() => setFrame(h.latestPreview?.url ?? null)}>Preview changes</Button>
        <Button disabled={!p.live_url} onClick={() => setFrame(p.live_url)}>View live project</Button>
        {!h.latestPreview?.url ? <span className="self-center text-sm text-muted-foreground">No preview deployment with a link yet.</span> : null}
      </div>
      {frame ? (
        <Panel title={<span className="break-all">{frame}</span>} action={<a href={frame} target="_blank" rel="noreferrer" className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-primary underline underline-offset-2">Open in new tab <ExternalLink className="size-3.5" /></a>}>
          <iframe key={frame} src={frame} title="Project site" className="h-[70vh] w-full rounded-md border bg-background" sandbox="allow-scripts allow-same-origin allow-forms" />
          <p className="mt-2 text-xs text-muted-foreground">This is the actual site, not a screenshot. If the frame stays empty, the site does not allow embedding — use “Open in new tab”.</p>
        </Panel>
      ) : null}
      <Panel title="Monitored checks">
        {all.length ? (
          <ul className="divide-y text-sm">
            {all.map((x) => (
              <li key={x.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2">
                <div className="min-w-0">
                  <p className="truncate font-medium">{x.name} <span className="font-normal text-muted-foreground">· {x.kind === "uptime" ? "site availability" : "critical function (read-only request)"}</span></p>
                  <p className="truncate text-muted-foreground">{x.url} · every {x.interval_min} min · last check {x.last_checked_at ? fmtDateTime(x.last_checked_at) : "not run yet"} · last success {x.last_ok_at ? fmtDateTime(x.last_ok_at) : "never"}{x.last_error ? ` · ${x.last_error}` : ""}</p>
                </div>
                <span className="flex items-center gap-2">
                  <Pill tone={!x.enabled ? "neutral" : x.last_result === "ok" ? "success" : x.last_result === "fail" ? "danger" : "neutral"}>{!x.enabled ? "Paused" : x.last_result === "ok" ? "Passing" : x.last_result === "fail" ? "Failing" : "Not checked yet"}</Pill>
                  {canManage ? <button type="button" className="text-xs text-destructive underline" onClick={() => void act("check.remove", { id: x.id })}>Remove</button> : null}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">Not configured. No site or function is being monitored for this project.</p>
        )}
        {canManage ? (
          <div className="mt-4 space-y-3 border-t pt-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Check type"><Pick label="Check type" value={kind} onChange={(v) => setKind(v as "uptime" | "function")} options={[{ value: "uptime", label: "Site is reachable" }, { value: "function", label: "Critical function works" }]} /></Field>
              <Field label="Name"><Input value={c.name} onChange={(e) => setC({ ...c, name: e.target.value })} placeholder={kind === "uptime" ? "Home page responds" : "Certificate lookup returns a result"} /></Field>
              <Field label="URL to request" hint="A GET request only. Use a read-only or dedicated test address — never one that creates an order or payment."><Input type="url" value={c.url} onChange={(e) => setC({ ...c, url: e.target.value })} placeholder="https://" /></Field>
              <Field label="Text the response must contain (optional)"><Input value={c.text} onChange={(e) => setC({ ...c, text: e.target.value })} /></Field>
              <Field label="Check every (minutes)" hint="15 minutes is the shortest interval."><Input type="number" min={15} step={15} value={c.interval} onChange={(e) => setC({ ...c, interval: e.target.value })} /></Field>
            </div>
            <Button variant="outline" disabled={c.name.trim().length < 2 || !/^https?:\/\//.test(c.url)} onClick={async () => {
              const r = await act("check.save", { id: null, project_id: p.id, kind, name: c.name, url: c.url.trim(), expect_status: 200, expect_text: c.text.trim() || null, interval_min: Math.max(15, Number(c.interval) || 15), enabled: true });
              if (r.ok) setC({ name: "", url: "", text: "", interval: "15" });
            }}>Add check</Button>
          </div>
        ) : null}
      </Panel>
      {canManage ? (
        <Panel title="Live site and hosting">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Production URL"><Input type="url" value={live} onChange={(e) => setLive(e.target.value)} placeholder="https://" /></Field>
            <Field label="Vercel project ID" hint="Deployment events for this ID are shown on this project."><Input value={vercel} onChange={(e) => setVercel(e.target.value)} placeholder="prj_…" /></Field>
          </div>
          <Button className="mt-3" variant="outline" onClick={() => void act("project.update", { project_id: p.id, status: p.status, repo_full_name: p.repo_full_name, base_branch: p.base_branch, live_url: live.trim() || null, vercel_project_id: vercel.trim() || null, contributor_ids: data.projectMembers.filter((m) => m.project_id === p.id).map((m) => m.member_id), reason: null })}>Save</Button>
        </Panel>
      ) : null}
    </div>
  );
}

function Incidents({ p }: { p: Project }) {
  const { data } = useWorkspace();
  const rows = data.incidents.filter((i) => i.project_id === p.id);
  if (!rows.length) return <Empty title="No incidents recorded for this project" />;
  return <ul className="space-y-3">{rows.map((i) => <IncidentCard key={i.id} id={i.id} />)}</ul>;
}

function Handovers({ p, canManage }: { p: Project; canManage: boolean }) {
  const { data } = useWorkspace();
  const rows = data.handovers.filter((h) => h.project_id === p.id);
  return (
    <div className="space-y-3">
      {canManage ? <HandoverForm projectId={p.id} /> : null}
      {rows.length ? <ul className="space-y-3">{rows.map((h) => <HandoverCard key={h.id} h={h} />)}</ul> : <Empty title="No handover prepared for this project" />}
    </div>
  );
}
