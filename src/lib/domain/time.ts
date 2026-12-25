import type { Holiday, Team } from "./types";
import { WEEKDAYS } from "./types";

export const DEFAULT_TZ = "Asia/Kolkata";

/** Calendar date (YYYY-MM-DD) in the company timezone. */
export function dateInTz(now: Date, tz: string = DEFAULT_TZ): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** Wall-clock time (HH:MM, 24h) in the company timezone. */
export function timeInTz(now: Date, tz: string = DEFAULT_TZ): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(now);
}

export function weekdayOf(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1)).getUTCDay();
}

export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  const t = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, (d ?? 1) + days));
  return t.toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

export function minutesOf(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

export function isHoliday(date: string, holidays: Pick<Holiday, "date">[]): boolean {
  return holidays.some((h) => h.date === date);
}

/** A team is in office when the weekday is one of its working days and the date is not a holiday. */
export function isWorkingDay(team: Pick<Team, "working_days">, date: string, holidays: Pick<Holiday, "date">[]): boolean {
  return team.working_days.includes(weekdayOf(date)) && !isHoliday(date, holidays);
}

export function nextWorkingDay(team: Pick<Team, "working_days">, after: string, holidays: Pick<Holiday, "date">[]): string | null {
  for (let i = 1; i <= 21; i++) {
    const d = addDays(after, i);
    if (isWorkingDay(team, d, holidays)) return d;
  }
  return null;
}

export function fmtDate(date: string | null | undefined): string {
  if (!date) return "—";
  const [y, m, d] = date.slice(0, 10).split("-").map(Number);
  const t = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1));
  return `${WEEKDAYS[t.getUTCDay()] ?? ""}, ${t.getUTCDate()} ${t.toLocaleString("en-IN", { month: "short", timeZone: "UTC" })} ${t.getUTCFullYear()}`;
}

export function fmtDateTime(iso: string | null | undefined, tz: string = DEFAULT_TZ): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: tz,
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(iso));
}

export function fmtTime(hhmm: string): string {
  const mins = minutesOf(hhmm);
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  const suffix = h >= 12 ? "pm" : "am";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${suffix}`;
}
