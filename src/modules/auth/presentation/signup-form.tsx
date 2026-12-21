"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function SignupForm() {
  const router = useRouter();
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [tenantName, setTenantName] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    void fetch("/api/auth/bootstrap")
      .then((res) => res.json())
      .then((data: { needsBootstrap?: boolean; allowPublicSignup?: boolean }) => {
        setAllowed(Boolean(data.needsBootstrap || data.allowPublicSignup));
      })
      .catch(() => setAllowed(false));
  }, []);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    const response = await fetch("/api/auth/bootstrap", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tenantName, displayName, email, password }),
    });
    const data = (await response.json()) as { error?: string };
    setPending(false);
    if (!response.ok) {
      setError(data.error ?? "Could not create the workspace.");
      return;
    }
    router.push("/settings/whatsapp");
    router.refresh();
  }

  if (allowed === false) {
    return (
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Signup is closed</CardTitle>
          <CardDescription>Ask a workspace owner for an invitation link.</CardDescription>
        </CardHeader>
        <CardContent>
          <Link className="text-[#2C3F5E] underline" href="/login">
            Back to sign in
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="w-full max-w-md shadow-lg">
      <CardHeader>
        <p className="text-xs font-medium tracking-[0.2em] text-[#66A0CC] uppercase">Nexara WACRM</p>
        <CardTitle className="text-2xl text-[#2C3F5E]">Create workspace</CardTitle>
        <CardDescription>This first-run setup is available while the database has no users.</CardDescription>
      </CardHeader>
      <CardContent>
        <form className="space-y-4" onSubmit={onSubmit}>
          <div className="space-y-2">
            <Label htmlFor="tenantName">Workspace name</Label>
            <Input id="tenantName" value={tenantName} onChange={(e) => setTenantName(e.target.value)} required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="displayName">Your name</Label>
            <Input id="displayName" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
          <Button type="submit" className="w-full" disabled={pending || allowed === null}>
            {pending ? "Creating…" : "Create workspace"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
