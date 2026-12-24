"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function SignupForm() {
  const router = useRouter();
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [needsBootstrap, setNeedsBootstrap] = useState(false);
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
        setNeedsBootstrap(Boolean(data.needsBootstrap));
        setAllowed(Boolean(data.needsBootstrap || data.allowPublicSignup));
      })
      .catch(() => setAllowed(false));
  }, []);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    const response = await fetch(needsBootstrap ? "/api/auth/bootstrap" : "/api/auth/signup", {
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
    router.push("/dashboard");
    router.refresh();
  }

  if (allowed === false) {
    return (
      <div>
        <h2 className="text-2xl font-semibold text-white">Signup is closed</h2>
        <p className="mt-2 text-sm text-white/65">Ask a workspace owner for an invitation link.</p>
        <Link className="mt-4 inline-block text-white underline" href="/login">
          Back to sign in
        </Link>
      </div>
    );
  }

  return (
    <div>
      <p className="text-xs tracking-[0.2em] text-[#66A0CC] uppercase">{needsBootstrap ? "First workspace" : "New workspace"}</p>
      <h2 className="mt-2 text-2xl font-semibold text-white">Create workspace</h2>
      <form className="mt-6 space-y-4" onSubmit={onSubmit}>
        <div className="space-y-2">
          <Label htmlFor="tenantName" className="text-white/80">Workspace name</Label>
          <Input id="tenantName" className="h-11 bg-white/8 text-white" value={tenantName} onChange={(e) => setTenantName(e.target.value)} required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="displayName" className="text-white/80">Your name</Label>
          <Input id="displayName" className="h-11 bg-white/8 text-white" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="email" className="text-white/80">Email</Label>
          <Input id="email" type="email" className="h-11 bg-white/8 text-white" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password" className="text-white/80">Password</Label>
          <Input id="password" type="password" minLength={8} className="h-11 bg-white/8 text-white" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </div>
        {error ? <p className="rounded-xl bg-[#B33A3A]/20 px-3 py-2 text-sm text-[#ffd4d4]">{error}</p> : null}
        <button type="submit" className="nx-btn-primary h-11 w-full" disabled={pending || allowed === null}>
          {pending ? "Creating…" : "Create workspace"}
        </button>
      </form>
    </div>
  );
}
