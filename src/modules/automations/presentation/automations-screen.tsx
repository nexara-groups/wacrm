"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function AutomationsScreen() {
  const [data, setData] = useState<{ automations: Array<{ id: string; name: string; triggerType: string }>; logs: Array<{ id: string; status: string }>; flows: Array<{ id: string; name: string }>; runs: Array<{ id: string; status: string }> } | null>(null);
  const [form, setForm] = useState({ name: "", triggerType: "inbound_message", keyword: "", actionType: "send_text", text: "Thanks!" });
  const [flowName, setFlowName] = useState("Welcome flow");

  async function load() {
    const res = await fetch("/api/automations");
    if (res.ok) setData(await res.json());
  }

  useEffect(() => {
    void fetch("/api/automations").then(async (res) => {
      if (res.ok) setData(await res.json());
    });
  }, []);

  async function create(event: FormEvent) {
    event.preventDefault();
    await fetch("/api/automations", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
    await load();
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold text-[#2C3F5E]">Automations & Flows</h1>
      <Card>
        <CardHeader><CardTitle>New rule</CardTitle></CardHeader>
        <CardContent>
          <form className="grid gap-2 md:grid-cols-2" onSubmit={create}>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Rule name" required />
            <select className="h-8 rounded-lg border px-2 text-sm" value={form.triggerType} onChange={(e) => setForm({ ...form, triggerType: e.target.value })}>
              <option value="inbound_message">Inbound message</option>
              <option value="keyword_match">Keyword match</option>
              <option value="contact_created">Contact created</option>
              <option value="tag_added">Tag added</option>
              <option value="deal_stage_changed">Deal stage changed</option>
            </select>
            <Input value={form.keyword} onChange={(e) => setForm({ ...form, keyword: e.target.value })} placeholder="Keyword" />
            <Input value={form.text} onChange={(e) => setForm({ ...form, text: e.target.value })} placeholder="Reply text" />
            <Button type="submit">Save rule</Button>
          </form>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Flow builder</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          <Input value={flowName} onChange={(e) => setFlowName(e.target.value)} />
          <Button onClick={async () => {
            await fetch("/api/flows", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: flowName, nodes: [{ nodeType: "trigger" }, { nodeType: "condition", config: { keyword: "hello" } }, { nodeType: "action", config: { actionType: "send_text", text: "Hi!" } }] }) });
            await load();
          }}>Save flow</Button>
        </CardContent>
      </Card>
      <div className="grid gap-3 md:grid-cols-2">
        <Card><CardHeader><CardTitle>Rules</CardTitle></CardHeader><CardContent>{data?.automations.map((item) => <p key={item.id}>{item.name} · {item.triggerType}</p>)}</CardContent></Card>
        <Card><CardHeader><CardTitle>Flows</CardTitle></CardHeader><CardContent>{data?.flows.map((item) => <p key={item.id}>{item.name}</p>)}</CardContent></Card>
        <Card><CardHeader><CardTitle>Execution history</CardTitle></CardHeader><CardContent>{data?.logs.map((item) => <p key={item.id}>{item.status}</p>)}{data?.runs.map((item) => <p key={item.id}>Flow {item.status}</p>)}</CardContent></Card>
      </div>
    </div>
  );
}
