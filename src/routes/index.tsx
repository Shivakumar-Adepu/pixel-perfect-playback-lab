import { createFileRoute, Link } from "@tanstack/react-router";
import { CalendarCheck, GitPullRequest, MessageCircle, Siren } from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "koderainfotech Workdesk — daily plans without daily prompts" },
      { name: "description", content: "Workdesk plans each team's office day, sends the plan to the lead, follows up on updates and watches live projects." },
      { property: "og:title", content: "koderainfotech Workdesk" },
      { property: "og:description", content: "Workdesk plans each team's office day, sends the plan to the lead, follows up on updates and watches live projects." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

const POINTS = [
  { icon: CalendarCheck, title: "A plan for every person in office", text: "Client work first, then ongoing internal projects, then one new project for whoever is still free." },
  { icon: MessageCircle, title: "Sent to the lead on WhatsApp", text: "The morning plan, reminders for missing updates and handovers reach the right lead without forwarding." },
  { icon: GitPullRequest, title: "Code goes to the real repository", text: "Members upload changed files to a task and Workdesk raises one commit and a pull request on GitHub." },
  { icon: Siren, title: "Alerts when live work breaks", text: "Failed deployments, sites that stop responding and broken key features open one incident for the owning team." },
];

function Index() {
  return (
    <main className="min-h-screen bg-sidebar text-sidebar-foreground">
      <div className="mx-auto max-w-5xl px-5 py-10 sm:py-16">
        <p className="text-sm font-semibold tracking-wide text-sidebar-primary">koderainfotech</p>
        <h1 className="mt-3 max-w-2xl text-4xl font-semibold tracking-tight sm:text-5xl">Workdesk</h1>
        <p className="mt-4 max-w-xl text-lg text-sidebar-foreground/80">
          Every team member knows what to work on today. Leads get the plan on their phone. Nobody writes daily prompts.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link to="/auth" className="rounded-md bg-sidebar-primary px-5 py-2.5 text-sm font-semibold text-sidebar-primary-foreground hover:opacity-90">
            Sign in to your workspace
          </Link>
          <Link
            to="/w/$ws/today"
            params={{ ws: "demo" }}
            className="rounded-md border border-sidebar-border px-5 py-2.5 text-sm font-semibold hover:bg-sidebar-accent"
          >
            Open the demo workspace
          </Link>
        </div>
        <ul className="mt-12 grid gap-4 sm:grid-cols-2">
          {POINTS.map((p) => (
            <li key={p.title} className="rounded-lg border border-sidebar-border bg-sidebar-accent/40 p-5">
              <p.icon className="size-5 text-sidebar-primary" aria-hidden />
              <h2 className="mt-3 font-semibold">{p.title}</h2>
              <p className="mt-1 text-sm text-sidebar-foreground/75">{p.text}</p>
            </li>
          ))}
        </ul>
        <p className="mt-10 text-sm text-sidebar-foreground/60">
          The demo workspace uses sample teams and projects. It never sends WhatsApp messages or writes to a repository.
        </p>
      </div>
    </main>
  );
}
