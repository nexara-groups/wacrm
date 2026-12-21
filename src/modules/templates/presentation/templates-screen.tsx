"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { IconPlus } from "@/shared/ui/animated-icons";

interface Template {
  id: string;
  name: string;
  category: string;
  language: string;
  bodyText: string;
  status: string;
  headerType: string | null;
  footerText: string | null;
}

export function TemplatesScreen() {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [status, setStatus] = useState("");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    name: "",
    category: "Marketing",
    language: "en_US",
    bodyText: "Hello {{1}}, your order is ready.",
    footerText: "",
    headerType: "text",
    headerContent: "",
  });

  async function load() {
    const params = new URLSearchParams();
    if (status) params.set("status", status);
    const response = await fetch(`/api/templates?${params}`);
    if (response.ok) setTemplates(await response.json());
  }

  useEffect(() => {
    const params = new URLSearchParams();
    if (status) params.set("status", status);
    void fetch(`/api/templates?${params}`).then(async (response) => {
      if (response.ok) setTemplates(await response.json());
    });
  }, [status]);

  async function create(event: FormEvent) {
    event.preventDefault();
    await fetch("/api/templates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    setOpen(false);
    await load();
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[var(--t-3)]">Sync Meta templates and submit new ones for approval.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => void fetch("/api/templates/sync", { method: "POST" }).then(() => load())}>
            Sync from Meta
          </Button>
          <Button className="nx-icon-host" onClick={() => setOpen(true)}><IconPlus /> Create template</Button>
        </div>
      </div>
      <select className="h-8 rounded-lg border px-2 text-sm" value={status} onChange={(e) => setStatus(e.target.value)}>
        <option value="">All statuses</option>
        <option>APPROVED</option>
        <option>PENDING</option>
        <option>REJECTED</option>
        <option>Draft</option>
      </select>
      <div className="grid gap-3 md:grid-cols-2">
        {templates.map((template) => (
          <Card key={template.id}>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>{template.name}</CardTitle>
              <Badge>{template.status}</Badge>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">{template.category} · {template.language}</p>
              <p className="mt-2 text-sm">{template.bodyText}</p>
            </CardContent>
          </Card>
        ))}
      </div>
      {open ? (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/30 p-4">
          <form className="grid w-full max-w-3xl gap-4 rounded-xl bg-card p-5 md:grid-cols-2" onSubmit={create}>
            <div className="space-y-2">
              <Input placeholder="template_name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
              <Input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
              <Input value={form.language} onChange={(e) => setForm({ ...form, language: e.target.value })} />
              <Textarea value={form.bodyText} onChange={(e) => setForm({ ...form, bodyText: e.target.value })} />
              <Input placeholder="Footer" value={form.footerText} onChange={(e) => setForm({ ...form, footerText: e.target.value })} />
              <div className="flex gap-2">
                <Button type="submit">Submit to Meta</Button>
                <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              </div>
            </div>
            <div className="rounded-xl bg-[#dfe4ea] p-4">
              <div className="ml-auto max-w-[90%] rounded-2xl bg-white p-3 text-sm text-[#111A24] shadow">
                {form.headerContent ? <p className="font-medium">{form.headerContent}</p> : null}
                <p>{form.bodyText.replace("{{1}}", "Alex")}</p>
                {form.footerText ? <p className="mt-2 text-xs text-muted-foreground">{form.footerText}</p> : null}
              </div>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
