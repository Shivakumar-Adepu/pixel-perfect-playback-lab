import { useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { blockedReason, MAX_CODE_FILES, MAX_DELIVERABLE_BYTES } from "@/lib/domain/files";
import type { Project } from "@/lib/domain/types";
import { useWorkspace } from "@/lib/workspace/context";
import { Field, Pick, Pill } from "./ui";

interface Picked {
  path: string;
  file: File;
  blocked: string | null;
}

export function SubmitWork({ project, taskId }: { project: Project; taskId?: string }) {
  const { data, viewer, act, upload, mode } = useWorkspace();
  const tasks = data.tasks.filter((t) => t.project_id === project.id && t.status !== "done");
  const [task, setTask] = useState(taskId && tasks.some((t) => t.id === taskId) ? taskId : "");
  const [kind, setKind] = useState<"code" | "file">("code");
  const [files, setFiles] = useState<Picked[]>([]);
  const [deletes, setDeletes] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const folderRef = useRef<HTMLInputElement>(null);
  const filesRef = useRef<HTMLInputElement>(null);

  function add(list: FileList | null) {
    if (!list) return;
    const next = Array.from(list).map((file) => {
      // Folder uploads carry the path inside the chosen folder; drop the folder's own name so paths are relative to the repository root.
      const rel = file.webkitRelativePath ? file.webkitRelativePath.split("/").slice(1).join("/") : file.name;
      const blocked = kind === "code" ? blockedReason(rel, file.size) : file.size > MAX_DELIVERABLE_BYTES ? "Larger than 20 MB" : null;
      return { path: rel, file, blocked };
    });
    setFiles((prev) => [...prev.filter((p) => !next.some((n) => n.path === p.path)), ...next]);
  }

  const allowed = files.filter((f) => !f.blocked);
  const deleteList = deletes.split("\n").map((s) => s.trim()).filter(Boolean);
  const badDelete = deleteList.find((p) => blockedReason(p, 0));
  const ready = task && (allowed.length > 0 || (kind === "code" && deleteList.length > 0)) && (kind === "file" || message.trim().length >= 3) && !badDelete && allowed.length + deleteList.length <= MAX_CODE_FILES;

  async function submit() {
    if (!upload) {
      toast.error("Uploads are switched off in the demo workspace. Sign in to your company workspace to send files.");
      return;
    }
    setBusy(true);
    try {
      const folder = `submissions/${crypto.randomUUID()}`;
      const saved = [];
      for (const f of allowed) saved.push({ path: f.path, action: "add_or_change" as const, storage_path: await upload(project.id, folder, f.path, f.file), size: f.file.size });
      const all = [...saved, ...(kind === "code" ? deleteList.map((p) => ({ path: p, action: "delete" as const, storage_path: null, size: 0 })) : [])];
      const r = await act("submission.create", { task_id: task, kind, commit_message: kind === "code" ? message : message.trim() || null, files: all });
      if (r.ok) {
        setFiles([]);
        setDeletes("");
        setMessage("");
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "The upload failed. Your files are still selected — try again.");
    }
    setBusy(false);
  }

  if (!viewer.member_id) return null;
  return (
    <div className="space-y-3 text-sm">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Task"><Pick label="Choose a task" value={task} onChange={setTask} options={tasks.map((t) => ({ value: t.id, label: t.title }))} /></Field>
        <Field label="What are you uploading?">
          <Pick label="Upload type" value={kind} onChange={(v) => { setKind(v as "code" | "file"); setFiles([]); }} options={[{ value: "code", label: "Code changes for GitHub" }, { value: "file", label: "Deliverable kept in private project files" }]} />
        </Field>
      </div>
      {kind === "code" ? (
        <p className="rounded-md bg-muted px-3 py-2 text-muted-foreground">
          Repository: <strong className="text-foreground">{project.repo_full_name ?? "not connected"}</strong> · base branch <strong className="text-foreground">{project.base_branch}</strong>. Only the files listed below change. Files you do not upload are left exactly as they are.
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <input ref={filesRef} type="file" multiple hidden onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
        <input ref={folderRef} type="file" hidden onChange={(e) => { add(e.target.files); e.target.value = ""; }} {...{ webkitdirectory: "" }} />
        <Button type="button" variant="outline" onClick={() => filesRef.current?.click()}>Choose files</Button>
        {kind === "code" ? <Button type="button" variant="outline" onClick={() => folderRef.current?.click()}>Choose a folder</Button> : null}
      </div>
      {files.length ? (
        <ul className="divide-y rounded-md border">
          {files.map((f) => (
            <li key={f.path} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-3 py-1.5">
              {kind === "code" ? (
                <Input aria-label={`Repository path for ${f.file.name}`} value={f.path} onChange={(e) => setFiles(files.map((x) => (x === f ? { ...x, path: e.target.value, blocked: blockedReason(e.target.value, f.file.size) } : x)))} className="h-8 font-mono text-xs" />
              ) : (
                <span className="truncate">{f.path}</span>
              )}
              <span className="flex items-center gap-2">
                <Pill tone={f.blocked ? "danger" : "success"}>{f.blocked ?? (kind === "code" ? "Add or change" : `${Math.ceil(f.file.size / 1024)} KB`)}</Pill>
                <button type="button" className="text-xs underline" onClick={() => setFiles(files.filter((x) => x !== f))}>Remove</button>
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      {kind === "code" ? (
        <>
          <Field label="Files to delete from the repository (optional)" hint="One path per line. Nothing is deleted unless you list it here.">
            <Textarea rows={2} value={deletes} onChange={(e) => setDeletes(e.target.value)} className="font-mono text-xs" placeholder="src/old-page.html" />
          </Field>
          {badDelete ? <p className="text-destructive">“{badDelete}”: {blockedReason(badDelete, 0)}</p> : null}
          <Field label="Commit message"><Input value={message} onChange={(e) => setMessage(e.target.value)} maxLength={300} placeholder="Add services page cards" /></Field>
        </>
      ) : (
        <Field label="Note (optional)"><Input value={message} onChange={(e) => setMessage(e.target.value)} maxLength={300} /></Field>
      )}
      <Button disabled={!ready || busy} onClick={submit}>{busy ? "Uploading…" : kind === "code" ? "Update GitHub" : "Save to project files"}</Button>
      {mode === "demo" ? <p className="text-xs text-muted-foreground">The demo never uploads files or writes to a repository.</p> : null}
    </div>
  );
}
