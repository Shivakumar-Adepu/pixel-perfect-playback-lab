import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { buildDemo, DEMO_VIEWER } from "@/lib/domain/demo-data";
import { teamsWorking } from "@/lib/domain/selectors";
import { dateInTz } from "@/lib/domain/time";
import type { Viewer, WorkspaceData } from "@/lib/domain/types";
import type { ActionPayload, ActionType, ActResult } from "./actions";
import { demoAct, demoPlan } from "./demo-engine";

export interface Workspace {
  mode: "demo" | "company";
  ws: string;
  data: WorkspaceData;
  viewer: Viewer;
  today: string;
  busy: boolean;
  /** Present only when signed in to the company workspace. */
  signOut?: () => void;
  /** Saves a file to private project storage and returns its storage path. Company workspace only. */
  upload?: (projectId: string, folder: string, relativePath: string, file: File) => Promise<string>;
  /** A short-lived link to a private file. Company workspace only. */
  fileLink?: (storagePath: string) => Promise<string | null>;
  act: <K extends ActionType>(type: K, payload: ActionPayload<K>) => Promise<ActResult>;
}

export const WorkspaceContext = createContext<Workspace | null>(null);

export function useWorkspace(): Workspace {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error("useWorkspace must be used inside a workspace");
  return ctx;
}

export function reportResult(result: ActResult) {
  if (result.ok) {
    if (result.message) toast.success(result.message);
  } else toast.error(result.error);
  return result.ok;
}

export function DemoWorkspaceProvider({ children }: { children: ReactNode }) {
  const [today] = useState(() => dateInTz(new Date()));
  const [data, setData] = useState<WorkspaceData>(() => {
    const d = buildDemo(today);
    // Team A plans first, then Team C, the way the morning job walks through the teams.
    for (const team of teamsWorking(d, today)) demoPlan(d, team.id, today, null, "Scheduled planner (demo)");
    return d;
  });
  const latest = useRef(data);
  const act = useCallback(
    async <K extends ActionType>(type: K, payload: ActionPayload<K>): Promise<ActResult> => {
      const next = demoAct(latest.current, today, type, payload);
      latest.current = next.data;
      setData(next.data);
      reportResult(next.result);
      return next.result;
    },
    [today],
  );
  const value = useMemo<Workspace>(() => ({ mode: "demo", ws: "demo", data, viewer: DEMO_VIEWER, today, busy: false, act }), [data, today, act]);
  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}
