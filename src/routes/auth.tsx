import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/workdesk/ui";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>): { redirect?: string } => {
    const r = s["redirect"];
    return typeof r === "string" && r.startsWith("/") && !r.startsWith("//") ? { redirect: r } : {};
  },
  head: () => ({
    meta: [
      { title: "Sign in — koderainfotech Workdesk" },
      { name: "description", content: "Sign in to your koderainfotech Workdesk workspace." },
      { property: "og:title", content: "Sign in — koderainfotech Workdesk" },
      { property: "og:description", content: "Sign in to your koderainfotech Workdesk workspace." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const target = search.redirect ?? "/w/company/today";

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_e, session) => {
      if (session) void navigate({ href: target, replace: true });
    });
    return () => data.subscription.unsubscribe();
  }, [navigate, target]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    if (mode === "in") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) toast.error(error.message);
    } else {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: window.location.origin + target, data: { full_name: name } },
      });
      if (error) toast.error(error.message);
      else if (!data.session) setSent(true);
    }
    setBusy(false);
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-sm">
        <p className="text-sm font-semibold text-primary">koderainfotech</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">{mode === "in" ? "Sign in to Workdesk" : "Create your Workdesk account"}</h1>
        {sent ? (
          <p className="mt-6 rounded-lg border bg-card p-4 text-sm">
            Check your email and open the confirmation link. You will land on the page you were trying to open.
          </p>
        ) : (
          <form onSubmit={submit} className="mt-6 space-y-4 rounded-lg border bg-card p-5">
            {mode === "up" ? (
              <Field label="Full name">
                <Input value={name} onChange={(e) => setName(e.target.value)} required maxLength={100} autoComplete="name" />
              </Field>
            ) : null}
            <Field label="Work email" {...(mode === "up" ? { hint: "Use the email HR added for you, so Workdesk can match you to your team." } : {})}>
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
            </Field>
            <Field label="Password">
              <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} autoComplete={mode === "in" ? "current-password" : "new-password"} />
            </Field>
            <Button type="submit" className="w-full" disabled={busy}>
              {busy ? "Please wait…" : mode === "in" ? "Sign in" : "Create account"}
            </Button>
            <button type="button" className="w-full text-sm text-primary underline-offset-2 hover:underline" onClick={() => setMode(mode === "in" ? "up" : "in")}>
              {mode === "in" ? "First time here? Create an account" : "Already have an account? Sign in"}
            </button>
          </form>
        )}
        <p className="mt-4 text-center text-sm text-muted-foreground">
          <Link to="/w/$ws/today" params={{ ws: "demo" }} className="underline underline-offset-2">
            Open the demo workspace instead
          </Link>
        </p>
      </div>
    </main>
  );
}
