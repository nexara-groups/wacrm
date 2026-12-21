"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { IconPlus } from "@/shared/ui/animated-icons";

interface Broadcast {
  id: string;
  name: string;
  templateName: string;
  status: string;
  totalRecipients: number;
  sentCount: number;
  deliveredCount: number;
  readCount: number;
  failedCount: number;
}

export function BroadcastsScreen() {
  const [items, setItems] = useState<Broadcast[]>([]);
  const [preview, setPreview] = useState<number | null>(null);
  const [form, setForm] = useState({ name: "", templateName: "", audience: "all", variable: "" });

  useEffect(() => {
    void fetch("/api/broadcasts").then(async (res) => {
      if (res.ok) setItems(await res.json());
    });
  }, []);

  async function create(event: FormEvent) {
    event.preventDefault();
    await fetch("/api/broadcasts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: form.name,
        templateName: form.templateName,
        audience: { type: form.audience },
        templateVariables: form.variable ? { "1": form.variable } : {},
      }),
    });
    const res = await fetch("/api/broadcasts");
    if (res.ok) setItems(await res.json());
  }

  return (
    <div className="space-y-4">
      <p className="text-[var(--t-3)]">Create campaigns, preview the audience, and track delivery.</p>
      <Card>
        <CardHeader><CardTitle>Create broadcast</CardTitle></CardHeader>
        <CardContent>
          <form className="grid gap-2 md:grid-cols-2" onSubmit={create}>
            <Input placeholder="Campaign name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            <Input placeholder="Template name" value={form.templateName} onChange={(e) => setForm({ ...form, templateName: e.target.value })} required />
            <select className="h-8 rounded-lg border px-2 text-sm" value={form.audience} onChange={(e) => setForm({ ...form, audience: e.target.value })}>
              <option value="all">All contacts</option>
            </select>
            <Input placeholder="Template variable {{1}}" value={form.variable} onChange={(e) => setForm({ ...form, variable: e.target.value })} />
            <Button type="button" variant="outline" onClick={async () => {
              const res = await fetch("/api/broadcasts/preview", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ audience: { type: form.audience } }) });
              const data = (await res.json()) as { count?: number };
              setPreview(data.count ?? 0);
            }}>Preview audience</Button>
            <Button type="submit" className="nx-icon-host"><IconPlus /> Queue broadcast</Button>
          </form>
          {preview !== null ? <p className="mt-2 text-sm">Audience count: {preview}</p> : null}
        </CardContent>
      </Card>
      <div className="grid gap-3">
        {items.map((item) => (
          <Card key={item.id}>
            <CardHeader><CardTitle>{item.name}</CardTitle></CardHeader>
            <CardContent className="text-sm">
              {item.templateName} · {item.status} · sent {item.sentCount}/{item.totalRecipients} · delivered {item.deliveredCount} · read {item.readCount} · failed {item.failedCount}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
