import { createFileRoute, Link, Outlet } from "@tanstack/react-router";
import { Bell, CalendarDays, ClipboardCheck, FolderKanban, Handshake, Inbox, ListChecks, Menu, Settings, Sunrise, UserMinus, Users } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { hasRole } from "@/lib/domain/selectors";
import { fmtDate } from "@/lib/domain/time";
import { cn } from "@/lib/utils";
import { CompanyWorkspaceProvider } from "@/lib/workspace/company";
import { DemoWorkspaceProvider, useWorkspace } from "@/lib/workspace/context";

export const Route = createFileRoute("/w/$ws")({
  head: () => ({ meta: [{ title: "koderainfotech Workdesk" }, { name: "robots", content: "noindex" }] }),
  component: WorkspaceLayout,
});

const MAIN = [
  { to: "/w/$ws/today", label: "Today", icon: Sunrise },
  { to: "/w/$ws/my-work", label: "My Work", icon: ListChecks },
  { to: "/w/$ws/updates", label: "Updates", icon: ClipboardCheck },
  { to: "/w/$ws/alerts", label: "Alerts", icon: Bell },
] as const;
const MANAGE = [
  { to: "/w/$ws/capacity", label: "Unassigned members", icon: UserMinus, staff: false },
  { to: "/w/$ws/handover", label: "Next team handover", icon: Handshake, staff: false },
  { to: "/w/$ws/projects", label: "Projects", icon: FolderKanban, staff: false },
  { to: "/w/$ws/teams", label: "Teams and attendance", icon: Users, staff: false },
  { to: "/w/$ws/intake", label: "Client intake", icon: Inbox, staff: true },
  { to: "/w/$ws/summary", label: "Founder summary", icon: CalendarDays, staff: true },
  { to: "/w/$ws/settings", label: "Settings", icon: Settings, staff: true },
] as const;

function WorkspaceLayout() {
  const { ws } = Route.useParams();
  if (ws === "demo") {
    return (
      <DemoWorkspaceProvider>
        <Shell />
      </DemoWorkspaceProvider>
    );
  }
  return (
    <CompanyWorkspaceProvider>
      <Shell />
    </CompanyWorkspaceProvider>
  );
}

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const { ws, viewer, data } = useWorkspace();
  const staff = hasRole(viewer, "founder", "hr");
  const unread = data.notifications.filter((n) => !n.read_at).length;
  const item = "flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-sidebar-foreground/85 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground";
  const active = { className: "bg-sidebar-accent text-sidebar-accent-foreground font-medium" };
  const group = (title: string, children: ReactNode) => (
    <div>
      <p className="px-2.5 pb-1 text-xs font-semibold tracking-wide text-sidebar-foreground/50 uppercase">{title}</p>
      <div className="space-y-0.5">{children}</div>
    </div>
  );
  return (
    <div className="space-y-5">
      {group(
        "Daily work",
        MAIN.map((n) => (
          <Link key={n.to} to={n.to} params={{ ws }} className={item} activeProps={active} {...(onNavigate ? { onClick: onNavigate } : {})}>
            <n.icon className="size-4 shrink-0" aria-hidden />
            <span className="min-w-0 flex-1 truncate">{n.label}</span>
            {n.label === "Alerts" && unread ? <span className="rounded-full bg-sidebar-primary px-1.5 text-xs font-semibold text-sidebar-primary-foreground">{unread}</span> : null}
          </Link>
        )),
      )}
      {group(
        "Manage",
        MANAGE.filter((n) => !n.staff || staff).map((n) => (
          <Link key={n.to} to={n.to} params={{ ws }} className={item} activeProps={active} {...(onNavigate ? { onClick: onNavigate } : {})}>
            <n.icon className="size-4 shrink-0" aria-hidden />
            <span className="min-w-0 flex-1 truncate">{n.label}</span>
          </Link>
        )),
      )}
    </div>
  );
}

function Shell() {
  const { ws, mode, viewer, today, data, signOut } = useWorkspace();
  const [open, setOpen] = useState(false);
  const unread = data.notifications.filter((n) => !n.read_at).length;
  const account = (
    <div className="text-xs text-sidebar-foreground/70">
      <p className="truncate font-medium text-sidebar-foreground">{viewer.name}</p>
      <p className="truncate capitalize">{viewer.roles.join(" · ") || "member"}</p>
      {signOut ? (
        <button type="button" onClick={signOut} className="mt-2 underline underline-offset-2">
          Sign out
        </button>
      ) : (
        <Link to="/auth" className="mt-2 inline-block underline underline-offset-2">
          Sign in to your workspace
        </Link>
      )}
    </div>
  );
  return (
    <div className="min-h-screen bg-background md:pl-60">
      <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col bg-sidebar px-3 py-4 text-sidebar-foreground md:flex">
        <Link to="/w/$ws/today" params={{ ws }} className="mb-5 block px-2.5">
          <span className="block text-xs font-semibold text-sidebar-primary">koderainfotech</span>
          <span className="text-lg font-semibold">Workdesk</span>
        </Link>
        <div className="flex-1 overflow-y-auto">
          <NavLinks />
        </div>
        <div className="border-t border-sidebar-border px-2.5 pt-3">{account}</div>
      </aside>

      <header className="sticky top-0 z-30 flex items-center justify-between gap-3 bg-sidebar px-4 py-2.5 text-sidebar-foreground md:hidden">
        <div className="min-w-0">
          <span className="block text-[11px] font-semibold text-sidebar-primary">koderainfotech</span>
          <span className="text-sm font-semibold">Workdesk · {fmtDate(today)}</span>
        </div>
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger className="rounded-md p-2 hover:bg-sidebar-accent" aria-label="Open menu">
            <Menu className="size-5" />
          </SheetTrigger>
          <SheetContent side="right" className="w-72 border-sidebar-border bg-sidebar text-sidebar-foreground">
            <SheetHeader>
              <SheetTitle className="text-sidebar-foreground">Menu</SheetTitle>
            </SheetHeader>
            <div className="flex-1 overflow-y-auto px-3">
              <NavLinks onNavigate={() => setOpen(false)} />
            </div>
            <div className="border-t border-sidebar-border p-4">{account}</div>
          </SheetContent>
        </Sheet>
      </header>

      {mode === "demo" ? (
        <div role="status" className="border-b bg-warning-soft px-4 py-2 text-sm text-warning">
          <strong className="font-semibold">Demo workspace.</strong> Sample teams and projects only. Nothing here is saved, and no WhatsApp message, GitHub commit or deployment is real.
        </div>
      ) : null}

      <main className="mx-auto max-w-6xl px-4 pt-5 pb-24 md:px-8 md:pb-10">
        <Outlet />
      </main>

      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t bg-card md:hidden">
        {MAIN.map((n) => (
          <Link
            key={n.to}
            to={n.to}
            params={{ ws }}
            className="relative flex flex-col items-center gap-0.5 py-2 text-xs text-muted-foreground"
            activeProps={{ className: "text-primary font-semibold" }}
          >
            <n.icon className="size-5" aria-hidden />
            {n.label}
            {n.label === "Alerts" && unread ? (
              <span className={cn("absolute top-1 right-[28%] rounded-full bg-destructive px-1.5 text-[10px] font-semibold text-destructive-foreground")}>{unread}</span>
            ) : null}
          </Link>
        ))}
      </nav>
    </div>
  );
}
