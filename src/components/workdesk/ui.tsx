import { Link, useRouter } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { isWorkingDay } from "@/lib/domain/time";
import type { WorkspaceData } from "@/lib/domain/types";
import { cn } from "@/lib/utils";
import { useWorkspace } from "@/lib/workspace/context";

export type Tone = "neutral" | "success" | "warning" | "danger" | "info";
const TONES: Record<Tone, string> = {
  neutral: "bg-muted text-muted-foreground",
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  danger: "bg-danger-soft text-destructive",
  info: "bg-info-soft text-info",
};

export function Pill({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  return <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap", TONES[tone])}>{children}</span>;
}

export const STATUS_TONE: Record<string, Tone> = {
  ready: "neutral", assigned: "info", in_progress: "info", blocked: "danger", in_review: "warning", testing: "warning", done: "success", paused: "neutral",
  active: "success", completed: "success", archived: "neutral", open: "danger", acknowledged: "warning", recovered: "success",
  succeeded: "success", failed: "danger", queued: "neutral", building: "info", saved: "neutral", pushing: "info", pushed: "success", conflict: "warning",
  healthy: "success", degraded: "warning", down: "danger", unknown: "neutral", not_configured: "neutral",
  connected: "success", demo: "neutral", present: "success", scheduled: "info", absent: "danger", leave: "warning",
};

export function PageHeader({ title, sub, actions }: { title: string; sub?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {sub ? <p className="mt-1 text-sm text-muted-foreground">{sub}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}

export function Panel({ title, action, children, className }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-lg border bg-card", className)}>
      {title ? (
        <div className="flex items-center justify-between gap-3 border-b px-4 py-3">
          <h2 className="min-w-0 text-sm font-semibold">{title}</h2>
          {action}
        </div>
      ) : null}
      <div className="p-4">{children}</div>
    </section>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed bg-card px-4 py-8 text-center">
      <p className="font-medium">{title}</p>
      {children ? <div className="mt-1 text-sm text-muted-foreground">{children}</div> : null}
    </div>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-medium">{label}</span>
      {children}
      {hint ? <span className="mt-1 block text-xs text-muted-foreground">{hint}</span> : null}
    </label>
  );
}

export function Pick({ value, onChange, options, label, className }: { value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; label: string; className?: string }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-label={label} className={cn("w-full", className)}>
        <SelectValue placeholder={label} />
      </SelectTrigger>
      <SelectContent>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** In-app link for paths stored in records (notifications, summaries). */
export function RecordLink({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  const router = useRouter();
  return (
    <a
      href={href}
      className={className}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey) return;
        e.preventDefault();
        router.history.push(href);
      }}
    >
      {children}
    </a>
  );
}

/** The team a page shows: the one in the link, else the viewer's team, else the first team in office today. */
export function pickTeam(data: WorkspaceData, today: string, viewerMemberId: string | null, wanted: string | undefined) {
  const own = data.members.find((m) => m.id === viewerMemberId)?.team_id;
  const working = data.teams.filter((t) => isWorkingDay(t, today, data.holidays));
  return (
    data.teams.find((t) => t.id === wanted) ??
    working.find((t) => t.id === own) ??
    (viewerMemberId && own && !working.length ? data.teams.find((t) => t.id === own) : undefined) ??
    working[0] ??
    data.teams.find((t) => t.id === own) ??
    data.teams[0]
  );
}

export function TeamTabs({ current, to }: { current: string | undefined; to: "/w/$ws/today" | "/w/$ws/updates" | "/w/$ws/capacity" }) {
  const { data, ws, today } = useWorkspace();
  return (
    <nav aria-label="Teams" className="mb-4 flex gap-1 overflow-x-auto">
      {data.teams.map((t) => (
        <Link
          key={t.id}
          to={to}
          params={{ ws }}
          search={{ team: t.id }}
          className={cn(
            "rounded-md border px-3 py-1.5 text-sm font-medium whitespace-nowrap",
            t.id === current ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-accent",
          )}
        >
          {t.name}
          <span className="ml-1.5 text-xs font-normal opacity-80">{isWorkingDay(t, today, data.holidays) ? "in office" : "off today"}</span>
        </Link>
      ))}
    </nav>
  );
}
