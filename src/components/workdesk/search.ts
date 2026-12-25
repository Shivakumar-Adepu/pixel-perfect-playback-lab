export function teamSearch(s: Record<string, unknown>): { team?: string } {
  const t = s["team"];
  return typeof t === "string" && t.length < 80 ? { team: t } : {};
}
