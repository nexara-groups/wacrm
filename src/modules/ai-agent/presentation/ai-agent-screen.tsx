"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function AiAgentScreen() {
  const [data, setData] = useState<{ config: { provider: string | null; model: string | null; systemPrompt: string | null; autoReplyEnabled: boolean; dailySpendCap: number }; day: { tokens: number; cost: number }; docs: Array<{ id: string; title: string }> } | null>(null);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");

  async function load() {
    const res = await fetch("/api/ai");
    if (res.ok) setData(await res.json());
  }

  useEffect(() => {
    void fetch("/api/ai").then(async (res) => {
      if (res.ok) setData(await res.json());
    });
  }, []);

  return (
    <div className="space-y-4">
      <p className="text-[var(--t-3)]">Server-side model settings, spend caps, and knowledge base.</p>
      <Card>
        <CardHeader><CardTitle>Configuration</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          <p>Spend today: ${data?.day.cost ?? 0} · tokens {data?.day.tokens ?? 0} · cap ${data?.config.dailySpendCap ?? 0}</p>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={Boolean(data?.config.autoReplyEnabled)} onChange={async (e) => {
              await fetch("/api/ai", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ autoReplyEnabled: e.target.checked }) });
              await load();
            }} />
            Auto-reply inbound messages
          </label>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Knowledge base</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title" />
          <Textarea value={content} onChange={(e) => setContent(e.target.value)} placeholder="FAQ or document" />
          <Button onClick={async () => {
            await fetch("/api/ai/knowledge", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title, content }) });
            setTitle(""); setContent("");
            await load();
          }}>Add document</Button>
          {data?.docs.map((doc) => <p key={doc.id}>{doc.title}</p>)}
        </CardContent>
      </Card>
    </div>
  );
}
