// The demo workspace: sample company data built in the browser. It never touches the database,
// WhatsApp, GitHub or hosting, and resets on reload.
import { keywordsOf } from "./planner";
import { addDays, weekdayOf } from "./time";
import type { Level, Member, Role, Task, WorkspaceData } from "./types";

const iso = (date: string, hhmm: string) => new Date(`${date}T${hhmm}:00+05:30`).toISOString();

type Seed = [name: string, job: string, skills: string, level: Level, role?: Role];

const TEAM_A: Seed[] = [
  ["Ananya Iyer", "Team lead · full-stack", "node,react", "senior", "lead"],
  ["Rohan Mehta", "Frontend developer", "react", "intermediate"],
  ["Priya Nair", "UI designer", "ui-design", "intermediate"],
  ["Karthik Reddy", "Backend developer", "node,sql", "senior"],
  ["Sneha Kulkarni", "Content writer", "content,seo", "intermediate"],
  ["Arjun Singh", "QA tester", "testing", "intermediate"],
  ["Meera Pillai", "Frontend intern", "react", "beginner"],
  ["Vikram Joshi", "Python developer", "python,sql", "intermediate"],
  ["Farhan Sheikh", "WordPress and SEO", "wordpress,seo", "intermediate"],
  ["Divya Menon", "Design intern", "ui-design", "beginner"],
  ["Aditya Rao", "Backend intern", "node", "beginner"],
  ["Neha Gupta", "Content intern", "content", "beginner"],
  ["Suresh Yadav", "QA tester", "testing", "intermediate"],
];
const TEAM_B: Seed[] = [
  ["Imran Qureshi", "Team lead · backend", "node,sql", "senior", "lead"],
  ["Pooja Deshmukh", "Frontend developer", "react", "intermediate"],
  ["Rahul Verma", "Frontend developer", "react", "intermediate"],
  ["Lakshmi Narayanan", "UI designer", "ui-design", "senior"],
  ["Tanvi Shah", "Content writer", "content", "intermediate"],
  ["Manoj Tiwari", "QA tester", "testing", "intermediate"],
  ["Kavya Hegde", "Frontend intern", "react", "beginner"],
  ["Nikhil Bansal", "Python developer", "python", "intermediate"],
  ["Shreya Ghosh", "Design intern", "ui-design", "beginner"],
  ["Deepak Chauhan", "Backend intern", "node", "beginner"],
  ["Ritu Agarwal", "Content intern", "content", "beginner"],
];
const TEAM_C: Seed[] = [
  ["Gauri Patil", "Team lead · frontend", "react,ui-design", "senior", "lead"],
  ["Sameer Khan", "Frontend developer", "react", "intermediate"],
  ["Aishwarya Rao", "Content writer", "content,seo", "intermediate"],
  ["Harish Bhat", "QA tester", "testing", "intermediate"],
  ["Nandini Das", "Backend developer", "node", "intermediate"],
  ["Yash Trivedi", "Frontend intern", "react", "beginner"],
  ["Pallavi Saxena", "Design intern", "ui-design", "beginner"],
  ["Ravi Shankar", "Python intern", "python", "beginner"],
  ["Zoya Ansari", "Content intern", "content", "beginner"],
  ["Mohan Krishnan", "QA intern", "testing", "beginner"],
];

function build(teamId: string, prefix: string, seeds: Seed[]): Member[] {
  return seeds.map(([full_name, job_role, skills, level, role], i) => ({
    id: `${prefix}${i + 1}`,
    team_id: teamId,
    user_id: null,
    full_name,
    email: `${full_name.toLowerCase().replace(/[^a-z]+/g, ".")}@example.com`,
    phone: null,
    job_role,
    app_role: role ?? "member",
    skills: skills.split(","),
    level,
    hours_per_day: 6,
    whatsapp_opt_in: role === "lead",
    active: true,
  }));
}

export const DEMO_VIEWER = { member_id: "a1", name: "Ananya Iyer (demo)", roles: ["founder", "hr", "lead"] as Role[] };

export function buildDemo(today: string): WorkspaceData {
  const w = weekdayOf(today);
  const day = (n: number) => (w + n) % 7;
  const lastA = addDays(today, -3);
  const members = [
    ...build("team-a", "a", TEAM_A),
    ...build("team-b", "b", TEAM_B),
    ...build("team-c", "c", TEAM_C),
    {
      id: "f1", team_id: null, user_id: null, full_name: "Founder (demo)", email: "founder@example.com", phone: null,
      job_role: "Founder", app_role: "founder" as Role, skills: [], level: "senior" as Level, hours_per_day: 0,
      whatsapp_opt_in: false, active: true,
    },
    {
      id: "h1", team_id: null, user_id: null, full_name: "Shalini Kapoor", email: "hr@example.com", phone: null,
      job_role: "HR and operations", app_role: "hr" as Role, skills: [], level: "senior" as Level, hours_per_day: 0,
      whatsapp_opt_in: false, active: true,
    },
  ];

  let pos = 0;
  const task = (
    id: string, project_id: string, milestone_id: string, title: string, deliverable: string, acceptance_check: string,
    skill: string, min_level: Level, effort: number, extra: Partial<Task> = {},
  ): Task => ({
    id, project_id, milestone_id, title, deliverable, acceptance_check, skill, min_level,
    effort_hours: effort, remaining_hours: effort, status: "ready", assignee_member_id: null, next_step: null,
    completed_output: null, evidence_url: null, branch: null, pr_url: null, pr_number: null, position: pos++,
    updated_at: iso(lastA, "17:10"), ...extra,
  });

  const base = {
    brief: "", deliverables: "", acceptance_criteria: "", backup_member_id: null, repo_full_name: null, base_branch: "main",
    repo_last_synced_at: null, live_url: null, vercel_project_id: null, generated: false, problem: null, target_users: null,
    demo_goal: null, demo_date: null, missing_decisions: [] as string[],
  };

  return {
    company: {
      id: "demo", name: "koderainfotech", timezone: "Asia/Kolkata", planning_time: "09:30", report_deadline: "17:30",
      work_end_time: "19:00", summary_time: "19:30", reminder_interval_min: 30, ack_window_min: 15, founder_escalation_min: 45,
      deadline_risk_days: 3, focus_areas: ["College training", "Intern operations", "Client websites", "Small SaaS products"],
      whatsapp_templates: {}, onboarding_done: true,
    },
    teams: [
      { id: "team-a", name: "Team A", working_days: [day(0), day(2), day(4)], lead_member_id: "a1", backup_member_id: "a4" },
      { id: "team-b", name: "Team B", working_days: [day(1), day(3), day(5)], lead_member_id: "b1", backup_member_id: "b4" },
      { id: "team-c", name: "Team C", working_days: [day(0), day(1), day(3)], lead_member_id: "c1", backup_member_id: "c2" },
    ],
    members,
    attendance: [
      ...TEAM_A.slice(0, 12).map((_, i) => ({ id: `att-a${i + 1}`, member_id: `a${i + 1}`, date: today, status: "present" as const, note: null })),
      { id: "att-a13", member_id: "a13", date: today, status: "leave", note: "Planned leave" },
    ],
    holidays: [],
    projects: [
      {
        ...base, id: "p-dental", type: "client", name: "Clinic website", client_name: "Sharma Dental Care",
        brief: "Five-page website for a dental clinic in Pune with services, doctor profiles and an appointment enquiry form.",
        deliverables: "Home, Services, Doctors, Contact pages; appointment enquiry form; basic local SEO.",
        acceptance_criteria: "Pages load on mobile in under 3 seconds; enquiry form sends the clinic an email; client signs off content.",
        priority: "high", due_date: addDays(today, 6), status: "active", owning_team_id: "team-a", lead_member_id: "a1",
        backup_member_id: "a4", repo_full_name: "koderainfotech/sharma-dental-site", live_url: "https://sharma-dental.example.com",
        missing_decisions: ["Clinic has not confirmed whether online payment is needed for booking"],
        keywords: keywordsOf("dental clinic website services doctors appointment enquiry"), created_at: iso(addDays(today, -12), "11:00"),
      },
      {
        ...base, id: "p-cert", type: "internal", name: "Certificate Verification Portal", client_name: null,
        brief: "Colleges and employers can check whether a koderainfotech training certificate is genuine.",
        deliverables: "Lookup API, verification page, QR code on certificates, admin page to revoke a certificate.",
        acceptance_criteria: "A certificate number returns the trainee name, course and validity in under 2 seconds.",
        priority: "medium", due_date: null, status: "active", owning_team_id: "team-a", lead_member_id: "a1",
        problem: "Colleges email HR to confirm each certificate by hand.", target_users: "College placement cells, employers, past trainees",
        demo_goal: "Enter a sample certificate number and see the verified result page.", demo_date: addDays(today, 9),
        keywords: keywordsOf("certificate verification lookup trainee college employer qr revoke"), created_at: iso(addDays(today, -20), "10:00"),
      },
      {
        ...base, id: "p-sheet", type: "internal", name: "Intern Attendance Sheet Automation", client_name: null,
        brief: "Weekly attendance sheet prepared automatically for HR.", deliverables: "Script and shared sheet.",
        acceptance_criteria: "HR receives the sheet every Saturday.", priority: "low", due_date: null, status: "completed",
        owning_team_id: "team-b", lead_member_id: "b1", keywords: keywordsOf("intern attendance sheet weekly hr script"),
        created_at: iso(addDays(today, -60), "10:00"),
      },
    ],
    projectMembers: [],
    milestones: [
      { id: "m-d1", project_id: "p-dental", title: "Home and Services pages", target_date: addDays(today, 2), status: "open", position: 0 },
      { id: "m-d2", project_id: "p-dental", title: "Appointment enquiry and launch", target_date: addDays(today, 6), status: "open", position: 1 },
      { id: "m-c1", project_id: "p-cert", title: "Working lookup demo", target_date: addDays(today, 9), status: "open", position: 0 },
      { id: "m-c2", project_id: "p-cert", title: "QR codes and admin tools", target_date: addDays(today, 18), status: "open", position: 1 },
    ],
    tasks: [
      task("t-d0", "p-dental", "m-d1", "Build the Home page layout", "Home page live on the preview link", "Hero, services strip and map render on a 360px screen", "react", "intermediate", 6, {
        status: "done", remaining_hours: 0, assignee_member_id: "a2", completed_output: "Home page merged and visible on preview",
        evidence_url: "https://github.com/koderainfotech/sharma-dental-site/pull/4",
      }),
      task("t-d1", "p-dental", "m-d1", "Build the Services page with six treatment cards", "Services page on the preview link", "All six treatments show price range and open their detail section on mobile", "react", "intermediate", 6),
      task("t-d2", "p-dental", "m-d2", "Design the appointment enquiry form screens", "Figma frames for empty, error and success states", "Lead confirms the three states cover name, phone, preferred date and treatment", "ui-design", "intermediate", 5),
      task("t-d3", "p-dental", "m-d1", "Write treatment descriptions for six services", "Six descriptions of 80–100 words in the shared doc", "Each description names the treatment, duration and aftercare, with no medical claims", "content", "intermediate", 5),
      task("t-d4", "p-dental", "m-d2", "Add local SEO titles and descriptions for all pages", "Title and meta description on five pages", "Each page has a unique title with ‘Pune’ and a description under 155 characters", "seo", "intermediate", 4),
      task("t-d5", "p-dental", "m-d1", "Add doctor profile photos and bios", "Doctors page with three profiles", "Photos are the ones supplied by the clinic", "react", "beginner", 3, { status: "blocked" }),
      task("t-d6", "p-dental", "m-d2", "Test the enquiry form on Android and iPhone", "Test sheet with pass or fail for 12 cases", "Every failed case has a screenshot and steps", "testing", "intermediate", 4),
      task("t-c1", "p-cert", "m-c1", "Certificate lookup API", "GET /certificates/:number returns trainee, course and validity", "Sample numbers KIT-1001 to KIT-1005 return the right record; unknown numbers return ‘not found’", "node", "intermediate", 8, {
        status: "in_progress", remaining_hours: 3, assignee_member_id: "a4", next_step: "add the expiry-date check and the ‘revoked’ response",
        completed_output: "Lookup by certificate number works for valid records", evidence_url: "https://github.com/koderainfotech/cert-portal/pull/7",
      }),
      task("t-c2", "p-cert", "m-c1", "Verification result page", "Page that shows verified, expired or not found", "Each of the three results shows the correct colour, text and certificate details on mobile", "react", "beginner", 5),
      task("t-c3", "p-cert", "m-c1", "Write test cases for certificate lookup", "Sheet with 15 test cases", "Covers valid, expired, revoked, wrong format and empty input", "testing", "intermediate", 4),
      task("t-c4", "p-cert", "m-c1", "Bulk upload script for past certificate records", "Script that loads the 2024 CSV into the database", "All 212 rows load; duplicates are reported, not inserted twice", "python", "intermediate", 5),
      task("t-c5", "p-cert", "m-c2", "QR code module for printed certificates", "Function that returns a QR image for a certificate number", "Scanning the QR on a phone opens the verification page for that number", "node", "intermediate", 5),
      task("t-c6", "p-cert", "m-c1", "Help text for the verification page", "Three short help sections in plain English", "A first-time visitor can find where the certificate number is printed", "content", "beginner", 3),
      task("t-c7", "p-cert", "m-c2", "Admin page to revoke a certificate", "Admin screen with search and a revoke action", "Revoking a certificate makes the lookup return ‘revoked’ within one minute", "react", "intermediate", 6),
      task("t-c8", "p-cert", "m-c2", "Email text sent to colleges after verification", "Two email templates in the shared doc", "Each template is under 120 words and names the certificate number", "content", "intermediate", 3),
      task("t-c9", "p-cert", "m-c2", "Accessibility check of the verification page", "List of issues with severity", "Keyboard-only use and screen-reader labels are checked on every control", "testing", "intermediate", 3),
    ],
    dependencies: [
      { task_id: "t-d6", depends_on_task_id: "t-d2" },
      { task_id: "t-c9", depends_on_task_id: "t-c2" },
    ],
    plans: [],
    assignments: [],
    updates: [
      {
        id: "u1", task_id: "t-c1", member_id: "a4", plan_date: lastA, submitted_by_name: "Karthik Reddy",
        completed_output: "Lookup by certificate number works for valid records", evidence_url: "https://github.com/koderainfotech/cert-portal/pull/7",
        evidence_path: null, remaining: "Expiry-date check and revoked response", next_step: "add the expiry-date check and the ‘revoked’ response",
        new_status: "in_progress", created_at: iso(lastA, "17:05"),
      },
      {
        id: "u2", task_id: "t-d0", member_id: "a2", plan_date: lastA, submitted_by_name: "Rohan Mehta",
        completed_output: "Home page merged and visible on preview", evidence_url: "https://github.com/koderainfotech/sharma-dental-site/pull/4",
        evidence_path: null, remaining: null, next_step: null, new_status: "done", created_at: iso(lastA, "16:40"),
      },
    ],
    leadReports: [{ id: "lr1", team_id: "team-a", plan_date: lastA, submitted_by_name: "Ananya Iyer", submitted_at: iso(lastA, "17:20") }],
    blockers: [
      {
        id: "bl1", task_id: "t-d5", project_id: "p-dental", description: "Clinic has not sent the doctor photos and bios",
        owner_role: "hr", owner_member_id: "h1", raised_by_member_id: "a7", status: "open", resolution: null,
        created_at: iso(lastA, "15:30"), cleared_at: null,
      },
    ],
    handovers: [
      {
        id: "ho1", project_id: "p-cert", from_team_id: "team-b", to_team_id: "team-a",
        last_working_version: "Preview build from PR #7 — lookup works for valid certificates", commit_ref: "PR #7 · 3f9c2ab",
        demo_link: "https://cert-portal-preview.example.com", completed_work: "Database table for certificates; seed data KIT-1001 to KIT-1005",
        pending_issue: "Expired certificates still show as valid", next_step: "Add the expiry-date check in the lookup API, then connect the result page",
        responsible_member_id: "a4", created_by_name: "Imran Qureshi", created_at: iso(addDays(today, -1), "17:45"),
        acknowledged_by_name: null, acknowledged_at: null,
      },
    ],
    submissions: [],
    deployments: [
      {
        id: "dep1", project_id: "p-dental", provider: "vercel", external_id: "demo-1", environment: "production", state: "succeeded",
        commit_sha: "8d21f0c", branch: "main", url: "https://sharma-dental.example.com", created_at: iso(lastA, "18:02"), updated_at: iso(lastA, "18:04"),
      },
      {
        id: "dep2", project_id: "p-dental", provider: "vercel", external_id: "demo-2", environment: "preview", state: "failed",
        commit_sha: "b77e19a", branch: "workdesk/services-page", url: null, created_at: iso(today, "08:55"), updated_at: iso(today, "08:57"),
      },
    ],
    checks: [
      {
        id: "chk1", project_id: "p-dental", kind: "uptime", name: "Home page responds", url: "https://sharma-dental.example.com",
        expect_status: 200, expect_text: null, interval_min: 15, enabled: true, last_checked_at: iso(today, "09:15"),
        last_ok_at: iso(today, "09:15"), last_result: "ok", last_error: null, consecutive_failures: 0, consecutive_successes: 40,
      },
    ],
    incidents: [
      {
        id: "inc1", project_id: "p-dental", check_id: null, kind: "deployment", environment: "preview", dedupe_key: "deployment:p-dental:preview",
        title: "Preview deployment failed", detail: "Build failed on branch workdesk/services-page (commit b77e19a). Production is not affected.",
        status: "open", occurrences: 1, first_seen_at: iso(today, "08:57"), last_seen_at: iso(today, "08:57"), last_ok_at: iso(lastA, "18:04"),
        acknowledged_by_name: null, acknowledged_at: null, owner_member_id: null, recovered_at: null, notes: [],
      },
    ],
    notifications: [
      {
        id: "n1", event_key: "demo:incident:inc1", kind: "incident_alert", recipient_member_id: "a1", title: "Preview deployment failed — Clinic website",
        body: "Sharma Dental Care · preview · detected 8:57 am. Last successful deployment: production, 3 days ago.",
        link: "/w/demo/projects/p-dental?tab=incidents", wa_status: "not_sent", wa_error: "Demo workspace: WhatsApp messages are never sent",
        read_at: null, created_at: iso(today, "08:57"),
      },
    ],
    audit: [],
    summaries: [],
    integrations: [
      { key: "whatsapp", label: "WhatsApp Business", state: "demo", detail: "Not used in the demo workspace" },
      { key: "github", label: "GitHub", state: "demo", detail: "Not used in the demo workspace" },
      { key: "vercel", label: "Vercel deployments", state: "demo", detail: "Sample deployment records only" },
      { key: "ai", label: "AI planning service", state: "demo", detail: "The demo uses a fixed sample idea instead of an AI call" },
      { key: "scheduler", label: "Scheduled jobs", state: "demo", detail: "The demo plans when you open it" },
    ],
  };
}

/** Sample ideas the demo proposes for spare capacity. The first overlaps an existing project on purpose. */
export const DEMO_IDEAS = [
  {
    name: "Intern Credential Lookup",
    problem: "Employers want to verify an intern's training certificate",
    target_users: "Employers and colleges",
    deliverables: "Lookup page for certificate verification",
  },
  {
    name: "Intern Onboarding Checklist",
    problem: "New interns ask HR the same first-week questions and miss setup steps",
    target_users: "New interns and HR",
    deliverables: "Checklist page per intern, progress view for HR, reminder list",
    demo_goal: "HR opens one intern's checklist and sees which of 10 first-week steps are done",
    tasks: [
      ["Design the intern checklist screen", "Figma frame for the checklist with done and pending states", "Ten first-week steps fit on one mobile screen without scrolling sideways", "ui-design"],
      ["Create the checklist data API", "Endpoint that lists and ticks checklist steps for one intern", "Ticking a step and reloading shows it as done", "node"],
      ["Write the ten first-week steps", "Checklist text in the shared doc", "Each step starts with a verb and names who to ask for help", "content"],
      ["Build the checklist page", "Page that shows steps and lets an intern tick them", "Ticked steps stay ticked after refresh on mobile", "react"],
      ["Test the checklist on two phones", "Test sheet with 10 cases", "Each failed case has a screenshot", "testing"],
      ["Script to import the intern list", "Script that reads the HR sheet", "All interns in the sample sheet appear once", "python"],
    ] as [string, string, string, string][],
  },
];
