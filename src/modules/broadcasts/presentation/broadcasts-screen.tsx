"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { IconPlus } from "@/shared/ui/animated-icons";

interface Broadcast {
  id: string;
  name: string;
  templateName: string;
  status: string;
  scheduledAt: string | null;
  createdAt?: string;
  totalRecipients: number;
  sentCount: number;
  deliveredCount: number;
  readCount: number;
  failedCount: number;
}

interface Template {
  id: string;
  name: string;
  language: string;
  status: string;
  bodyText: string;
  footerText: string | null;
}

interface Contact {
  id: string;
  name: string | null;
  phone: string;
}

interface Tag {
  id: string;
  name: string;
}

interface Preview {
  count: number;
  estimatedCost: number;
  rate: number;
  recipients: Array<{ id: string; name: string | null; phone: string }>;
  excluded: Array<{ id: string; name: string | null; phone: string; reason: string }>;
}

const FETCH_INIT: RequestInit = { cache: "no-store" };

export function BroadcastsScreen() {
  const [items, setItems] = useState<Broadcast[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [contactSearch, setContactSearch] = useState("");
  const [form, setForm] = useState({
    name: "",
    templateName: "",
    audienceType: "all" as "all" | "tag" | "contacts",
    tagIds: [] as string[],
    contactIds: [] as string[],
    variables: {} as Record<string, string>,
    sendMode: "now" as "now" | "later",
    scheduledAt: "",
  });

  const selectedTemplate = templates.find((item) => item.name === form.templateName) ?? null;
  const variableKeys = useMemo(() => {
    const matches = selectedTemplate?.bodyText.match(/\{\{(\d+)\}\}/g) ?? [];
    return [...new Set(matches.map((item) => item.replace(/[{}]/g, "")))];
  }, [selectedTemplate]);

  const audience = useMemo(() => {
    if (form.audienceType === "tag") return { type: "tag" as const, tagIds: form.tagIds };
    if (form.audienceType === "contacts") return { type: "contacts" as const, contactIds: form.contactIds };
    return { type: "all" as const };
  }, [form.audienceType, form.tagIds, form.contactIds]);

  async function loadList() {
    const res = await fetch("/api/broadcasts", FETCH_INIT);
    if (res.ok) setItems(await res.json());
  }

  useEffect(() => {
    void Promise.all([
      fetch("/api/broadcasts", FETCH_INIT),
      fetch("/api/templates", FETCH_INIT),
      fetch("/api/contacts", FETCH_INIT),
      fetch("/api/contacts/tags", FETCH_INIT),
    ]).then(async ([broadcastRes, templateRes, contactRes, tagRes]) => {
      if (broadcastRes.ok) setItems(await broadcastRes.json());
      if (templateRes.ok) setTemplates(await templateRes.json());
      if (contactRes.ok) setContacts(await contactRes.json());
      if (tagRes.ok) setTags(await tagRes.json());
    });
  }, []);

  useEffect(() => {
    const handle = setTimeout(() => {
      void fetch("/api/broadcasts/preview", {
        method: "POST",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ audience }),
      }).then(async (res) => {
        if (res.ok) setPreview(await res.json());
      });
    }, 200);
    return () => clearTimeout(handle);
  }, [audience]);

  async function create(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    const response = await fetch("/api/broadcasts", {
      method: "POST",
      cache: "no-store",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: form.name,
        templateName: form.templateName,
        templateLanguage: selectedTemplate?.language ?? "en_US",
        audience,
        templateVariables: form.variables,
        scheduledAt: form.sendMode === "later" && form.scheduledAt ? new Date(form.scheduledAt).toISOString() : null,
      }),
    });
    const data = (await response.json()) as { error?: string; id?: string };
    setPending(false);
    if (!response.ok) {
      setError(data.error ?? "Could not create the broadcast.");
      return;
    }
    await loadList();
    if (data.id) window.location.href = `/broadcasts/${data.id}`;
  }

  const visibleContacts = contacts.filter((contact) => {
    const haystack = `${contact.name ?? ""} ${contact.phone}`.toLowerCase();
    return haystack.includes(contactSearch.toLowerCase());
  });

  return (
    <div className="space-y-4">
      <p className="text-[var(--t-3)]">Choose who receives a campaign, preview the WhatsApp message, then track every recipient.</p>
      {error ? <p className="rounded-lg border border-[var(--nx-error)]/30 bg-[var(--nx-error)]/8 p-3 text-sm text-[var(--nx-error)]">{error}</p> : null}
      <Card>
        <CardHeader><CardTitle>Create broadcast</CardTitle></CardHeader>
        <CardContent>
          <form className="grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]" onSubmit={create}>
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="campaign-name">Campaign name</Label>
                <Input id="campaign-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="campaign-template">Template</Label>
                <select
                  id="campaign-template"
                  className="h-8 w-full rounded-lg border px-2 text-sm"
                  value={form.templateName}
                  onChange={(e) => setForm({ ...form, templateName: e.target.value, variables: {} })}
                  required
                >
                  <option value="">Select a template</option>
                  {templates.map((template) => (
                    <option key={template.id} value={template.name} disabled={template.status !== "APPROVED"}>
                      {template.name} · {template.status}
                    </option>
                  ))}
                </select>
              </div>
              {variableKeys.map((key) => (
                <div key={key} className="space-y-1.5">
                  <Label htmlFor={`var-${key}`}>Variable {`{{${key}}}`}</Label>
                  <Input
                    id={`var-${key}`}
                    value={form.variables[key] ?? ""}
                    onChange={(e) => setForm({ ...form, variables: { ...form.variables, [key]: e.target.value } })}
                  />
                </div>
              ))}
              <div className="space-y-1.5">
                <Label>Audience</Label>
                <div className="flex flex-wrap gap-2">
                  {(["all", "tag", "contacts"] as const).map((type) => (
                    <Button key={type} type="button" variant={form.audienceType === type ? "default" : "outline"} onClick={() => setForm({ ...form, audienceType: type })}>
                      {type === "all" ? "All contacts" : type === "tag" ? "Filter by tags" : "Pick contacts"}
                    </Button>
                  ))}
                </div>
              </div>
              {form.audienceType === "tag" ? (
                <div className="flex flex-wrap gap-2">
                  {tags.map((tag) => {
                    const active = form.tagIds.includes(tag.id);
                    return (
                      <Button
                        key={tag.id}
                        type="button"
                        variant={active ? "default" : "outline"}
                        onClick={() =>
                          setForm({
                            ...form,
                            tagIds: active ? form.tagIds.filter((id) => id !== tag.id) : [...form.tagIds, tag.id],
                          })
                        }
                      >
                        {tag.name}
                      </Button>
                    );
                  })}
                </div>
              ) : null}
              {form.audienceType === "contacts" ? (
                <div className="space-y-2 rounded-lg border p-3">
                  <div className="flex gap-2">
                    <Input placeholder="Search name or phone" value={contactSearch} onChange={(e) => setContactSearch(e.target.value)} />
                    <Button type="button" variant="outline" onClick={() => setForm({ ...form, contactIds: visibleContacts.map((item) => item.id) })}>Select all</Button>
                    <Button type="button" variant="outline" onClick={() => setForm({ ...form, contactIds: [] })}>Clear</Button>
                  </div>
                  <div className="max-h-48 space-y-1 overflow-auto">
                    {visibleContacts.map((contact) => (
                      <label key={contact.id} className="flex items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={form.contactIds.includes(contact.id)}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              contactIds: e.target.checked
                                ? [...form.contactIds, contact.id]
                                : form.contactIds.filter((id) => id !== contact.id),
                            })
                          }
                        />
                        <span>{contact.name || "Unnamed"} · {contact.phone}</span>
                      </label>
                    ))}
                  </div>
                </div>
              ) : null}
              <div className="space-y-1.5">
                <Label>Schedule</Label>
                <div className="flex gap-2">
                  <Button type="button" variant={form.sendMode === "now" ? "default" : "outline"} onClick={() => setForm({ ...form, sendMode: "now" })}>Send now</Button>
                  <Button type="button" variant={form.sendMode === "later" ? "default" : "outline"} onClick={() => setForm({ ...form, sendMode: "later" })}>Schedule for later</Button>
                </div>
                {form.sendMode === "later" ? (
                  <Input type="datetime-local" value={form.scheduledAt} onChange={(e) => setForm({ ...form, scheduledAt: e.target.value })} required />
                ) : null}
              </div>
              <Button type="submit" className="nx-icon-host" disabled={pending || selectedTemplate?.status !== "APPROVED"}>
                <IconPlus /> {pending ? "Launching…" : form.sendMode === "later" ? "Schedule broadcast" : "Launch broadcast"}
              </Button>
            </div>
            <div className="space-y-3">
              <div className="rounded-xl bg-[#dfe4ea] p-4">
                <div className="ml-auto max-w-[90%] rounded-2xl bg-white p-3 text-sm text-[#111A24] shadow">
                  <p>{previewBody(selectedTemplate?.bodyText ?? "Select an approved template to preview the message.", form.variables)}</p>
                  {selectedTemplate?.footerText ? <p className="mt-2 text-xs text-muted-foreground">{selectedTemplate.footerText}</p> : null}
                </div>
              </div>
              <Card>
                <CardHeader><CardTitle>Selected recipients</CardTitle></CardHeader>
                <CardContent className="space-y-2 text-sm">
                  <p>{preview?.count ?? 0} {(preview?.count ?? 0) === 1 ? "contact" : "contacts"} · estimated ₹{preview?.estimatedCost ?? 0} at ₹{preview?.rate ?? 1.5}/message</p>
                  <div className="max-h-48 space-y-1 overflow-auto">
                    {(preview?.recipients ?? []).map((recipient) => (
                      <p key={recipient.id}>{recipient.name || "Unnamed"} · {recipient.phone}</p>
                    ))}
                  </div>
                  {(preview?.excluded.length ?? 0) > 0 ? (
                    <div className="rounded-lg border border-[var(--nx-error)]/30 bg-[var(--nx-error)]/8 p-2">
                      <p className="font-medium">Excluded</p>
                      {preview?.excluded.map((item) => (
                        <p key={item.id}>{item.name || item.phone} · {item.reason}</p>
                      ))}
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            </div>
          </form>
        </CardContent>
      </Card>
      <div className="grid gap-3">
        {items.map((item) => {
          const queued = Math.max(item.totalRecipients - item.sentCount - item.failedCount, 0);
          const done = item.totalRecipients ? Math.round(((item.sentCount + item.failedCount) / item.totalRecipients) * 100) : 0;
          return (
            <Link key={item.id} href={`/broadcasts/${item.id}`}>
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle>{item.name}</CardTitle>
                  <Badge>{item.status}</Badge>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  <p>{item.templateName} · {formatWhen(item.scheduledAt || item.createdAt)}</p>
                  <div className="h-2 overflow-hidden rounded-full bg-muted">
                    <div className="h-full bg-[var(--nx-action)]" style={{ width: `${done}%` }} />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Badge variant="outline">Total {item.totalRecipients}</Badge>
                    <Badge variant="outline">Queued {queued}</Badge>
                    <Badge variant="outline">Sent {item.sentCount}</Badge>
                    <Badge variant="outline">Delivered {item.deliveredCount}</Badge>
                    <Badge variant="outline">Read {item.readCount}</Badge>
                    <Badge variant="outline">Failed {item.failedCount}</Badge>
                  </div>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

function previewBody(body: string, variables: Record<string, string>): string {
  return body.replace(/\{\{(\d+)\}\}/g, (_, key: string) => variables[key] || `{{${key}}}`);
}

function formatWhen(value?: string | null): string {
  if (!value) return "Send now";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}
