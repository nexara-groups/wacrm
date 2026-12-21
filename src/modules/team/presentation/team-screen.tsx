"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface Member {
  userId: string;
  email: string;
  displayName: string | null;
  role: string;
  createdAt: string;
}

interface Invitation {
  id: string;
  email: string;
  role: string;
  expiresAt: string;
}

const ROLE_CARDS = [
  { role: "Owner", summary: "Full workspace control, including billing, WhatsApp connection, API keys, and team management." },
  { role: "Admin", summary: "Manages the team, WhatsApp connection, API keys, campaigns, and inbox operations. Billing stays with the owner." },
  { role: "Manager — Campaigns & Templates", summary: "Runs broadcasts, templates, automations, flows, and AI. Cannot manage billing, WhatsApp connection, API keys, or the team." },
  { role: "Member — Inbox & Contacts", summary: "Replies in Inbox, updates Contacts, and works Deals. Cannot run campaigns or open configuration screens." },
];

export function TeamScreen() {
  const [members, setMembers] = useState<Member[]>([]);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [canManage, setCanManage] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [joinUrl, setJoinUrl] = useState<string | null>(null);
  const [memberForm, setMemberForm] = useState({ name: "", email: "", role: "member", password: "" });
  const [inviteForm, setInviteForm] = useState({ email: "", role: "member" });

  async function load() {
    const [teamRes, meRes] = await Promise.all([fetch("/api/team", { cache: "no-store" }), fetch("/api/auth/me", { cache: "no-store" })]);
    if (!teamRes.ok) {
      setError(((await teamRes.json()) as { error?: string }).error ?? "Could not load the team.");
      return;
    }
    const data = (await teamRes.json()) as { members: Member[]; invitations: Invitation[] };
    setMembers(data.members);
    setInvitations(data.invitations);
    if (meRes.ok) {
      const me = (await meRes.json()) as { permissions?: string[] };
      setCanManage(Boolean(me.permissions?.includes("users:manage")));
    }
  }

  useEffect(() => {
    let cancelled = false;
    void Promise.all([fetch("/api/team", { cache: "no-store" }), fetch("/api/auth/me", { cache: "no-store" })]).then(
      async ([teamRes, meRes]) => {
        if (cancelled) return;
        if (!teamRes.ok) {
          setError(((await teamRes.json()) as { error?: string }).error ?? "Could not load the team.");
          return;
        }
        const data = (await teamRes.json()) as { members: Member[]; invitations: Invitation[] };
        setMembers(data.members);
        setInvitations(data.invitations);
        if (meRes.ok) {
          const me = (await meRes.json()) as { permissions?: string[] };
          setCanManage(Boolean(me.permissions?.includes("users:manage")));
        }
      },
    );
    return () => {
      cancelled = true;
    };
  }, []);

  async function addMember(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    const response = await fetch("/api/team/members", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(memberForm),
    });
    const data = (await response.json()) as { error?: string };
    if (!response.ok) {
      setError(data.error ?? "Could not add the team member.");
      return;
    }
    setMemberForm({ name: "", email: "", role: "member", password: "" });
    setNotice("Team member created. Share the email and password so they can sign in.");
    await load();
  }

  async function createInvite(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    const response = await fetch("/api/team/invitations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(inviteForm),
    });
    const data = (await response.json()) as { error?: string; joinUrl?: string };
    if (!response.ok) {
      setError(data.error ?? "Could not create the invitation.");
      return;
    }
    setJoinUrl(data.joinUrl ?? null);
    setInviteForm({ email: "", role: "member" });
    setNotice("Invitation created. Copy the join link and send it to your teammate.");
    await load();
  }

  async function changeRole(userId: string, role: string) {
    setError(null);
    const response = await fetch(`/api/team/members/${userId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role }),
    });
    if (!response.ok) {
      setError(((await response.json()) as { error?: string }).error ?? "Could not update the role.");
      return;
    }
    await load();
  }

  async function removeMember(userId: string) {
    setError(null);
    const response = await fetch(`/api/team/members/${userId}`, { method: "DELETE" });
    if (!response.ok) {
      setError(((await response.json()) as { error?: string }).error ?? "Could not remove the team member.");
      return;
    }
    await load();
  }

  async function revokeInvite(id: string) {
    setError(null);
    const response = await fetch(`/api/team/invitations/${id}`, { method: "DELETE" });
    if (!response.ok) {
      setError(((await response.json()) as { error?: string }).error ?? "Could not revoke the invitation.");
      return;
    }
    await load();
  }

  return (
    <div className="space-y-4">
      <p className="text-[var(--t-3)]">Invite teammates with their own login and a role that matches the work they do.</p>
      {error ? <p className="rounded-lg border border-[var(--nx-error)]/30 bg-[var(--nx-error)]/8 p-3 text-sm text-[var(--nx-error)]">{error}</p> : null}
      {notice ? <p className="rounded-lg border border-[var(--nx-success)]/30 bg-[var(--nx-success)]/8 p-3 text-sm text-[var(--nx-success)]">{notice}</p> : null}
      <div className="grid gap-3 md:grid-cols-2">
        {ROLE_CARDS.map((card) => (
          <Card key={card.role}>
            <CardHeader><CardTitle>{card.role}</CardTitle></CardHeader>
            <CardContent><p className="text-sm text-muted-foreground">{card.summary}</p></CardContent>
          </Card>
        ))}
      </div>
      <Card>
        <CardHeader><CardTitle>Team members</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {members.map((member) => (
            <div key={member.userId} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3">
              <div>
                <p className="font-medium">{member.displayName || member.email}</p>
                <p className="text-sm text-muted-foreground">{member.email}</p>
              </div>
              <div className="flex items-center gap-2">
                {canManage && member.role !== "owner" ? (
                  <select className="h-8 rounded-lg border px-2 text-sm" value={member.role} onChange={(e) => void changeRole(member.userId, e.target.value)}>
                    <option value="admin">Admin</option>
                    <option value="manager">Manager</option>
                    <option value="member">Member</option>
                  </select>
                ) : (
                  <Badge>{member.role}</Badge>
                )}
                {canManage && member.role !== "owner" ? (
                  <Button variant="outline" onClick={() => void removeMember(member.userId)}>Remove</Button>
                ) : null}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
      {canManage ? (
        <div className="grid gap-3 md:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>Add team member</CardTitle></CardHeader>
            <CardContent>
              <form className="space-y-3" onSubmit={addMember}>
                <div className="space-y-1.5">
                  <Label htmlFor="member-name">Full name</Label>
                  <Input id="member-name" value={memberForm.name} onChange={(e) => setMemberForm({ ...memberForm, name: e.target.value })} required />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="member-email">Email</Label>
                  <Input id="member-email" type="email" value={memberForm.email} onChange={(e) => setMemberForm({ ...memberForm, email: e.target.value })} required />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="member-role">Role</Label>
                  <select id="member-role" className="h-8 w-full rounded-lg border px-2 text-sm" value={memberForm.role} onChange={(e) => setMemberForm({ ...memberForm, role: e.target.value })}>
                    <option value="admin">Admin</option>
                    <option value="manager">Manager — Campaigns & Templates</option>
                    <option value="member">Member — Inbox & Contacts</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="member-password">Initial password</Label>
                  <Input id="member-password" type="password" minLength={8} value={memberForm.password} onChange={(e) => setMemberForm({ ...memberForm, password: e.target.value })} required />
                </div>
                <Button type="submit">Create login</Button>
              </form>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Invite with a join link</CardTitle></CardHeader>
            <CardContent>
              <form className="space-y-3" onSubmit={createInvite}>
                <div className="space-y-1.5">
                  <Label htmlFor="invite-email">Email</Label>
                  <Input id="invite-email" type="email" value={inviteForm.email} onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })} required />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="invite-role">Role</Label>
                  <select id="invite-role" className="h-8 w-full rounded-lg border px-2 text-sm" value={inviteForm.role} onChange={(e) => setInviteForm({ ...inviteForm, role: e.target.value })}>
                    <option value="admin">Admin</option>
                    <option value="manager">Manager — Campaigns & Templates</option>
                    <option value="member">Member — Inbox & Contacts</option>
                  </select>
                </div>
                <Button type="submit">Create invite link</Button>
              </form>
              {joinUrl ? (
                <div className="mt-3 space-y-2">
                  <p className="break-all font-mono text-xs">{joinUrl}</p>
                  <Button type="button" variant="outline" onClick={() => void navigator.clipboard.writeText(joinUrl)}>Copy link</Button>
                </div>
              ) : null}
            </CardContent>
          </Card>
        </div>
      ) : null}
      <Card>
        <CardHeader><CardTitle>Pending invitations</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {invitations.length === 0 ? <p className="text-sm text-muted-foreground">No pending invitations.</p> : null}
          {invitations.map((invitation) => (
            <div key={invitation.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-sm">
              <p>{invitation.email} · {invitation.role}</p>
              {canManage ? <Button variant="outline" onClick={() => void revokeInvite(invitation.id)}>Revoke</Button> : null}
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
