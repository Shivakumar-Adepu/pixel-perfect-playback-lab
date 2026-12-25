import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Field, PageHeader, Panel, Pick, Pill, STATUS_TONE } from "@/components/workdesk/ui";
import { hasRole, memberName } from "@/lib/domain/selectors";
import { fmtDate } from "@/lib/domain/time";
import { WEEKDAYS, type Level, type Member, type Role } from "@/lib/domain/types";
import { useWorkspace } from "@/lib/workspace/context";

export const Route = createFileRoute("/w/$ws/teams")({ component: TeamsPage });

const ATT = [
  { value: "clear", label: "Scheduled" },
  { value: "present", label: "Present" },
  { value: "absent", label: "Absent" },
  { value: "leave", label: "On leave" },
];

function TeamsPage() {
  const { data, today, viewer, act } = useWorkspace();
  const staff = hasRole(viewer, "founder", "hr");
  const [hDate, setHDate] = useState("");
  const [hName, setHName] = useState("");
  const noTeam = data.members.filter((m) => !m.team_id);
  return (
    <>
      <PageHeader
        title="Teams and attendance"
        sub={`Attendance for ${fmtDate(today)}. A correction after the morning plan re-plans only the affected work.`}
        actions={staff ? <><TeamDialog /><MemberDialog /></> : null}
      />
      <div className="space-y-4">
        {data.teams.map((t) => {
          const members = data.members.filter((m) => m.team_id === t.id);
          const canMark = staff || t.lead_member_id === viewer.member_id;
          return (
            <Panel
              key={t.id}
              title={<>{t.name} · {members.filter((m) => m.active).length} members · lead {memberName(data, t.lead_member_id)} · backup {memberName(data, t.backup_member_id)}</>}
              action={staff ? <TeamDialog teamId={t.id} /> : null}
            >
              <p className="mb-3 flex flex-wrap items-center gap-1.5 text-sm">
                <span className="mr-1 text-muted-foreground">Office days:</span>
                {WEEKDAYS.map((d, i) => <Pill key={d} tone={t.working_days.includes(i) ? "info" : "neutral"}>{d}{t.working_days.includes(i) ? "" : " off"}</Pill>)}
              </p>
              <ul className="divide-y text-sm">
                {members.map((m) => {
                  const att = data.attendance.find((a) => a.member_id === m.id && a.date === today);
                  return (
                    <li key={m.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2">
                      <div className="min-w-0">
                        <p className="truncate font-medium">{m.full_name}{m.active ? "" : " (inactive)"} <span className="font-normal text-muted-foreground">· {m.job_role}</span></p>
                        <p className="truncate text-muted-foreground">
                          {m.skills.join(", ") || "No skills recorded"} · {m.level} · {m.hours_per_day} hours a day{m.whatsapp_opt_in ? " · WhatsApp opted in" : ""}{att?.note ? ` · ${att.note}` : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {canMark ? (
                          <Pick className="w-32" label={`Attendance for ${m.full_name}`} value={att?.status ?? "clear"} onChange={(v) => void act("attendance.set", { member_id: m.id, date: today, status: v as "present" | "absent" | "leave" | "clear", note: null })} options={ATT} />
                        ) : (
                          <Pill tone={STATUS_TONE[att?.status ?? "scheduled"] ?? "neutral"}>{att?.status ?? "scheduled"}</Pill>
                        )}
                        {staff ? <MemberDialog member={m} /> : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </Panel>
          );
        })}
        {noTeam.length ? (
          <Panel title="Founder, HR and people without a team">
            <ul className="divide-y text-sm">
              {noTeam.map((m) => (
                <li key={m.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2">
                  <p className="truncate"><span className="font-medium">{m.full_name}</span> · {m.job_role} · {m.app_role}</p>
                  {staff ? <MemberDialog member={m} /> : null}
                </li>
              ))}
            </ul>
          </Panel>
        ) : null}
        <Panel title="Holidays">
          {data.holidays.length ? (
            <ul className="mb-3 space-y-1 text-sm">
              {data.holidays.map((h) => (
                <li key={h.id} className="flex items-center gap-3">
                  {fmtDate(h.date)} · {h.name}
                  {staff ? <button type="button" className="text-xs text-destructive underline" onClick={() => void act("holiday.remove", { id: h.id })}>Remove</button> : null}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mb-3 text-sm text-muted-foreground">No holidays added. Teams are not planned or reminded on a holiday.</p>
          )}
          {staff ? (
            <div className="grid gap-2 sm:grid-cols-[10rem_minmax(0,1fr)_auto]">
              <Input type="date" aria-label="Holiday date" value={hDate} onChange={(e) => setHDate(e.target.value)} />
              <Input aria-label="Holiday name" placeholder="Holiday name" value={hName} onChange={(e) => setHName(e.target.value)} />
              <Button variant="outline" disabled={!hDate || hName.trim().length < 2} onClick={async () => { const r = await act("holiday.add", { date: hDate, name: hName }); if (r.ok) { setHDate(""); setHName(""); } }}>Add holiday</Button>
            </div>
          ) : null}
        </Panel>
      </div>
    </>
  );
}

function TeamDialog({ teamId }: { teamId?: string }) {
  const { data, act } = useWorkspace();
  const t = data.teams.find((x) => x.id === teamId);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(t?.name ?? "");
  const [days, setDays] = useState<number[]>(t?.working_days ?? []);
  const [lead, setLead] = useState(t?.lead_member_id ?? "");
  const [backup, setBackup] = useState(t?.backup_member_id ?? "");
  const people = data.members.filter((m) => m.active && (!teamId || m.team_id === teamId)).map((m) => ({ value: m.id, label: m.full_name }));
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button variant="outline" size="sm">{t ? "Edit team" : "Add team"}</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>{t ? `Edit ${t.name}` : "Add a team"}</DialogTitle></DialogHeader>
        <Field label="Team name"><Input value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <fieldset className="text-sm">
          <legend className="mb-1 font-medium">Office days</legend>
          <div className="flex flex-wrap gap-3">
            {WEEKDAYS.map((d, i) => (
              <label key={d} className="flex items-center gap-1.5">
                <Checkbox checked={days.includes(i)} onCheckedChange={(c) => setDays(c ? [...days, i].sort() : days.filter((x) => x !== i))} />
                {d}
              </label>
            ))}
          </div>
        </fieldset>
        <Field label="Team lead"><Pick label="Choose a lead" value={lead} onChange={setLead} options={people} /></Field>
        <Field label="Backup contact" hint="Alerted when the lead does not acknowledge an incident in time."><Pick label="Choose a backup" value={backup} onChange={setBackup} options={people} /></Field>
        <DialogFooter>
          <Button disabled={name.trim().length < 2} onClick={async () => { const r = await act("team.save", { id: t?.id ?? null, name, working_days: days, lead_member_id: lead || null, backup_member_id: backup || null }); if (r.ok) setOpen(false); }}>Save team</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function MemberDialog({ member }: { member?: Member }) {
  const { data, act } = useWorkspace();
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({
    full_name: member?.full_name ?? "", email: member?.email ?? "", phone: member?.phone ?? "", job_role: member?.job_role ?? "", skills: member?.skills.join(", ") ?? "",
    team_id: member?.team_id ?? "none", app_role: member?.app_role ?? ("member" as Role), level: member?.level ?? ("beginner" as Level), hours: String(member?.hours_per_day ?? 6),
    opt: member?.whatsapp_opt_in ?? false, active: member?.active ?? true,
  });
  const set = (k: "full_name" | "email" | "phone" | "job_role" | "skills" | "hours") => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button variant={member ? "ghost" : "default"} size="sm">{member ? "Edit" : "Add member"}</Button></DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{member ? `Edit ${member.full_name}` : "Add a member"}</DialogTitle></DialogHeader>
        <Field label="Full name"><Input value={f.full_name} onChange={set("full_name")} /></Field>
        <Field label="Work email" hint="The person signs in with this email to see their own work."><Input type="email" value={f.email} onChange={set("email")} /></Field>
        <Field label="WhatsApp number" hint="Digits with country code, for example 919876543210."><Input inputMode="tel" value={f.phone} onChange={set("phone")} /></Field>
        <label className="flex items-start gap-2 text-sm"><Checkbox checked={f.opt} onCheckedChange={(c) => setF({ ...f, opt: c === true })} className="mt-0.5" />This person has agreed to receive Workdesk messages on WhatsApp</label>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Team"><Pick label="Team" value={f.team_id} onChange={(v) => setF({ ...f, team_id: v })} options={[{ value: "none", label: "No team (founder or HR)" }, ...data.teams.map((t) => ({ value: t.id, label: t.name }))]} /></Field>
          <Field label="Access"><Pick label="Access" value={f.app_role} onChange={(v) => setF({ ...f, app_role: v as Role })} options={[{ value: "member", label: "Member or intern" }, { value: "lead", label: "Team lead" }, { value: "hr", label: "HR and operations" }, { value: "founder", label: "Founder or admin" }]} /></Field>
          <Field label="Job title"><Input value={f.job_role} onChange={set("job_role")} /></Field>
          <Field label="Experience"><Pick label="Experience" value={f.level} onChange={(v) => setF({ ...f, level: v as Level })} options={[{ value: "beginner", label: "Beginner" }, { value: "intermediate", label: "Intermediate" }, { value: "senior", label: "Senior" }]} /></Field>
          <Field label="Skills" hint="Comma separated, e.g. react, testing"><Input value={f.skills} onChange={set("skills")} /></Field>
          <Field label="Hours available a day"><Input type="number" min={0} max={12} step={0.5} value={f.hours} onChange={set("hours")} /></Field>
        </div>
        <label className="flex items-center gap-2 text-sm"><Checkbox checked={f.active} onCheckedChange={(c) => setF({ ...f, active: c === true })} />Active</label>
        <DialogFooter>
          <Button
            disabled={f.full_name.trim().length < 2}
            onClick={async () => {
              const r = await act("member.save", {
                id: member?.id ?? null, team_id: f.team_id === "none" ? null : f.team_id, full_name: f.full_name, email: f.email.trim() || null, phone: f.phone.trim() || null,
                job_role: f.job_role, app_role: f.app_role, skills: f.skills.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean), level: f.level,
                hours_per_day: Number(f.hours) || 0, whatsapp_opt_in: f.opt, active: f.active,
              });
              if (r.ok) setOpen(false);
            }}
          >
            Save member
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
