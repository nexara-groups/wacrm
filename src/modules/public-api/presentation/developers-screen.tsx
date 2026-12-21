"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function DevelopersScreen() {
  const [data, setData] = useState<{ keys: Array<{ id: string; name: string; keyPrefix: string }>; webhooks: Array<{ id: string; url: string }>; deliveries: Array<{ id: string; eventType: string; status: string }> } | null>(null);
  const [created, setCreated] = useState<string | null>(null);
  const [url, setUrl] = useState("https://example.com/hooks");

  async function load() {
    const res = await fetch("/api/developers");
    if (res.ok) setData(await res.json());
  }

  useEffect(() => {
    void fetch("/api/developers").then(async (res) => {
      if (res.ok) setData(await res.json());
    });
  }, []);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold text-[#2C3F5E]">Developers</h1>
      <Card>
        <CardHeader><CardTitle>API keys</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          <Button onClick={async () => {
            const res = await fetch("/api/developers", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: "Default" }) });
            const json = (await res.json()) as { key?: string };
            setCreated(json.key ?? null);
            await load();
          }}>Create nx_live_ key</Button>
          {created ? <p className="font-mono text-sm">Copy now: {created}</p> : null}
          {data?.keys.map((key) => <p key={key.id}>{key.name} · {key.keyPrefix}…</p>)}
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Outbound webhooks</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          <Input value={url} onChange={(e) => setUrl(e.target.value)} />
          <Button onClick={async () => {
            await fetch("/api/developers", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "webhook", url, events: ["*"] }) });
            await load();
          }}>Add webhook</Button>
          {data?.webhooks.map((hook) => <p key={hook.id}>{hook.url}</p>)}
          {data?.deliveries.map((item) => <p key={item.id}>{item.eventType} · {item.status}</p>)}
        </CardContent>
      </Card>
    </div>
  );
}
