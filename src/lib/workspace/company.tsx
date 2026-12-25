import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

// Replaced with the signed-in company workspace once saved data is connected.
export function CompanyWorkspaceProvider(_props: { children: ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="max-w-sm text-center">
        <h1 className="text-xl font-semibold">Your company workspace is being set up</h1>
        <p className="mt-2 text-sm text-muted-foreground">You can look around the demo workspace in the meantime.</p>
        <Link to="/w/$ws/today" params={{ ws: "demo" }} className="mt-4 inline-block rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">
          Open the demo workspace
        </Link>
      </div>
    </main>
  );
}
