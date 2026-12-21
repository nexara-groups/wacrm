"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [needsBootstrap, setNeedsBootstrap] = useState(false);
  const [allowPublicSignup, setAllowPublicSignup] = useState(false);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    void fetch("/api/auth/bootstrap")
      .then((res) => res.json())
      .then((data: { needsBootstrap?: boolean; allowPublicSignup?: boolean }) => {
        setNeedsBootstrap(Boolean(data.needsBootstrap));
        setAllowPublicSignup(Boolean(data.allowPublicSignup));
      })
      .catch(() => undefined);
  }, []);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const data = (await response.json()) as { error?: string };
    setPending(false);
    if (!response.ok) {
      setError(data.error ?? "Could not sign in.");
      return;
    }
    router.push(searchParams.get("next") || "/dashboard");
    router.refresh();
  }

  return (
    <div>
      <p className="text-xs tracking-[0.2em] text-[#66A0CC] uppercase">Sign in</p>
      <h2 className="mt-2 text-2xl font-semibold text-white">Welcome back</h2>
      <p className="mt-1 text-sm text-white/65">Use your workspace email and password.</p>
      <form className="mt-6 space-y-4" onSubmit={onSubmit}>
        <div className="space-y-2">
          <Label htmlFor="email" className="text-white/80">Email</Label>
          <Input id="email" type="email" className="h-11 bg-white/8 text-white" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password" className="text-white/80">Password</Label>
          <Input
            id="password"
            type="password"
            className="h-11 bg-white/8 text-white"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>
        {error ? <p className="rounded-xl bg-[#B33A3A]/20 px-3 py-2 text-sm text-[#ffd4d4]">{error}</p> : null}
        <button type="submit" className="nx-btn-primary h-11 w-full" disabled={pending}>
          {pending ? "Signing in…" : "Sign in"}
        </button>
      </form>
      {needsBootstrap || allowPublicSignup ? (
        <p className="mt-4 text-sm text-white/65">
          {needsBootstrap ? "No workspace yet." : "New to Nexara WACRM?"}{" "}
          <Link className="text-white underline" href="/signup">
            Create a workspace
          </Link>
        </p>
      ) : null}
    </div>
  );
}
