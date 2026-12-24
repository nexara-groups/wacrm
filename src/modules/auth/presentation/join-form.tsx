"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function JoinForm({ token }: { token: string }) {
  const router = useRouter();
  const [email, setEmail] = useState<string | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    void fetch(`/api/auth/join?token=${encodeURIComponent(token)}`)
      .then(async (res) => {
        const data = (await res.json()) as { email?: string; role?: string; error?: string };
        if (!res.ok) throw new Error(data.error ?? "Invitation is invalid.");
        setEmail(data.email ?? null);
        setRole(data.role ?? null);
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Invitation is invalid."));
  }, [token]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    const response = await fetch("/api/auth/join", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, password, displayName }),
    });
    const data = (await response.json()) as { error?: string };
    setPending(false);
    if (!response.ok) {
      setError(data.error ?? "Could not accept the invitation.");
      return;
    }
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <div>
      <h2 className="text-2xl font-semibold text-white">Join workspace</h2>
      <p className="mt-1 text-sm text-white/65">
        {email ? `Invitation for ${email}${role ? ` as ${role}` : ""}.` : "Checking invitation…"}
      </p>
      <form className="mt-6 space-y-4" onSubmit={onSubmit}>
        <div className="space-y-2">
          <Label htmlFor="displayName" className="text-white/80">Your name</Label>
          <Input id="displayName" className="h-11 bg-white/8 text-white" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password" className="text-white/80">Create a password</Label>
          <Input
            id="password"
            type="password"
            minLength={8}
            className="h-11 bg-white/8 text-white"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>
        {error ? <p className="rounded-xl bg-[#B33A3A]/20 px-3 py-2 text-sm text-[#ffd4d4]">{error}</p> : null}
        <button type="submit" className="nx-btn-primary h-11 w-full" disabled={pending || !email}>
          {pending ? "Joining…" : "Accept invitation"}
        </button>
      </form>
      <p className="mt-4 text-sm text-white/65">
        Already have an account?{" "}
        <Link className="text-white underline" href="/login">
          Sign in
        </Link>
      </p>
    </div>
  );
}
