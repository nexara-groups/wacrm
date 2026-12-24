"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface Broadcast {
  id: string;
  name: string;
  templateName: string;
  templateLanguage: string;
  templateVariables: string | null;
  status: string;
  totalRecipients: number;
  sentCount: number;
  deliveredCount: number;
  readCount: number;
  failedCount: number;
}

interface Recipient {
  id: string;
  name: string | null;
  phone: string;
  status: string;
  sentAt: string | null;
  deliveredAt: string | null;
  readAt: string | null;
  errorMessage: string | null;
}

const FILTERS = ["all", "queued", "sent", "delivered", "read", "failed"] as const;

export function BroadcastDetailScreen({ id }: { id: string }) {
  const [broadcast, setBroadcast] = useState<Broadcast | null>(null);
  const [recipients, setRecipients] = useState<Recipient[]>([]);
  const [status, setStatus] = useState<(typeof FILTERS)[number]>("all");
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [autoRefresh, setAutoRefresh] = useState(true);

  async function load() {
    const params = new URLSearchParams();
    if (status !== "all") params.set("status", status);
    if (search) params.set("search", search);
    const [detailRes, recipientRes] = await Promise.all([
      fetch(`/api/broadcasts/${id}`, { cache: "no-store" }),
      fetch(`/api/broadcasts/${id}/recipients?${params}`, { cache: "no-store" }),
    ]);
    if (!detailRes.ok) {
      setError(((await detailRes.json()) as { error?: string }).error ?? "Could not load the campaign.");
      return;
    }
    setBroadcast(await detailRes.json());
    if (recipientRes.ok) setRecipients(await recipientRes.json());
  }

  useEffect(() => {
    let cancelled = false;
    async function refresh() {
      const params = new URLSearchParams();
      if (status !== "all") params.set("status", status);
      if (search) params.set("search", search);
      const [detailRes, recipientRes] = await Promise.all([
        fetch(`/api/broadcasts/${id}`, { cache: "no-store" }),
        fetch(`/api/broadcasts/${id}/recipients?${params}`, { cache: "no-store" }),
      ]);
      if (cancelled) return;
      if (!detailRes.ok) {
        setError(((await detailRes.json()) as { error?: string }).error ?? "Could not load the campaign.");
        return;
      }
      setBroadcast(await detailRes.json());
      if (recipientRes.ok) setRecipients(await recipientRes.json());
    }
    void refresh();
    if (!autoRefresh) return () => {
      cancelled = true;
    };
    const timer = setInterval(() => void refresh(), 4000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [id, status, search, autoRefresh]);

  async function retryFailed() {
    const response = await fetch(`/api/broadcasts/${id}/retry`, { method: "POST", cache: "no-store" });
    if (!response.ok) {
      setError(((await response.json()) as { error?: string }).error ?? "Could not retry failed recipients.");
      return;
    }
    await load();
  }

  const queued = Math.max((broadcast?.totalRecipients ?? 0) - (broadcast?.sentCount ?? 0) - (broadcast?.failedCount ?? 0), 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link href="/broadcasts" className="text-sm underline">Back to broadcasts</Link>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => void load()}>Refresh</Button>
          <Button variant="outline" onClick={() => setAutoRefresh((value) => !value)}>
            {autoRefresh ? "Auto-refresh on" : "Auto-refresh off"}
          </Button>
          <a href={`/api/broadcasts/${id}/export`}>
            <Button variant="outline">Export CSV</Button>
          </a>
          <Button onClick={() => void retryFailed()}>Retry failed</Button>
        </div>
      </div>
      {error ? <p className="rounded-lg border border-[var(--nx-error)]/30 bg-[var(--nx-error)]/8 p-3 text-sm text-[var(--nx-error)]">{error}</p> : null}
      {broadcast ? (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>{broadcast.name}</CardTitle>
            <Badge>{broadcast.status}</Badge>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p>{broadcast.templateName} · {broadcast.templateLanguage}</p>
            <div className="flex flex-wrap gap-2">
              <Badge variant="outline">Total {broadcast.totalRecipients}</Badge>
              <Badge variant="outline">Queued {queued}</Badge>
              <Badge variant="outline">Sent {broadcast.sentCount}</Badge>
              <Badge variant="outline">Delivered {broadcast.deliveredCount}</Badge>
              <Badge variant="outline">Read {broadcast.readCount}</Badge>
              <Badge variant="outline">Failed {broadcast.failedCount}</Badge>
            </div>
          </CardContent>
        </Card>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {FILTERS.map((filter) => (
          <Button key={filter} variant={status === filter ? "default" : "outline"} onClick={() => setStatus(filter)}>
            {filter}
          </Button>
        ))}
        <Input className="max-w-xs" placeholder="Search name or phone" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>
      <div className="overflow-auto rounded-xl border">
        <table className="w-full text-left text-sm">
          <thead className="bg-muted/40">
            <tr>
              <th className="p-3">Contact</th>
              <th className="p-3">Phone</th>
              <th className="p-3">Status</th>
              <th className="p-3">Sent</th>
              <th className="p-3">Delivered</th>
              <th className="p-3">Read</th>
              <th className="p-3">Failure reason</th>
            </tr>
          </thead>
          <tbody>
            {recipients.map((recipient) => (
              <tr key={recipient.id} className="border-t">
                <td className="p-3">{recipient.name || "Unnamed"}</td>
                <td className="p-3">{recipient.phone}</td>
                <td className="p-3"><Badge>{recipient.status}</Badge></td>
                <td className="p-3">{recipient.sentAt ?? "—"}</td>
                <td className="p-3">{recipient.deliveredAt ?? "—"}</td>
                <td className="p-3">{recipient.readAt ?? "—"}</td>
                <td className="p-3">{recipient.status === "failed" ? (recipient.errorMessage || "Delivery failed") : (recipient.errorMessage ?? "—")}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {recipients.length === 0 ? <p className="p-3 text-sm text-muted-foreground">No recipients match this filter.</p> : null}
      </div>
    </div>
  );
}
