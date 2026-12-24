"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { IconPlus } from "@/shared/ui/animated-icons";
import { formatRejectionReason } from "../domain/rejection-reason";
import {
  TEMPLATE_CATEGORIES,
  TEMPLATE_LANGUAGES,
  normalizeTemplateName,
  sampleValuesFor,
} from "../domain/template-form";

interface Template {
  id: string;
  name: string;
  category: string;
  language: string;
  bodyText: string;
  status: string;
  headerType: string | null;
  headerContent: string | null;
  footerText: string | null;
  buttonsJson: string | null;
  rejectionReason: string | null;
}

interface TemplateForm {
  name: string;
  category: string;
  language: string;
  bodyText: string;
  footerText: string;
  headerType: string;
  headerContent: string;
  buttonsText: string;
}

const EMPTY_FORM: TemplateForm = {
  name: "",
  category: "MARKETING",
  language: "en_US",
  bodyText: "Hello {{1}}, your order is ready.",
  footerText: "",
  headerType: "text",
  headerContent: "",
  buttonsText: "",
};

const FETCH_INIT: RequestInit = { cache: "no-store" };
const EDITABLE_STATUSES = new Set(["REJECTED", "APPROVED", "PAUSED", "Draft", "DRAFT"]);

export function TemplatesScreen() {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [status, setStatus] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Template | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [form, setForm] = useState<TemplateForm>(EMPTY_FORM);

  async function load(nextStatus = status) {
    const params = new URLSearchParams();
    if (nextStatus) params.set("status", nextStatus);
    const response = await fetch(`/api/templates?${params}`, FETCH_INIT);
    if (!response.ok) {
      throw new Error(await readError(response, "Could not load templates."));
    }
    setTemplates(await response.json());
  }

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams();
    if (status) params.set("status", status);
    setLoading(true);
    setError(null);
    void fetch(`/api/templates?${params}`, FETCH_INIT)
      .then(async (response) => {
        if (!response.ok) throw new Error(await readError(response, "Could not load templates."));
        const data = (await response.json()) as Template[];
        if (!cancelled) setTemplates(data);
      })
      .catch((cause: unknown) => {
        if (!cancelled) setError(cause instanceof Error ? cause.message : "Could not load templates.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [status]);

  async function syncFromMeta() {
    setSyncing(true);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch("/api/templates/sync", { method: "POST", cache: "no-store" });
      if (!response.ok) throw new Error(await readError(response, "Could not sync templates from Meta."));
      const result = (await response.json()) as { synced?: number };
      await load();
      setNotice(
        result.synced === 1
          ? "Synced 1 template from Meta."
          : `Synced ${result.synced ?? 0} templates from Meta.`,
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not sync templates from Meta.");
    } finally {
      setSyncing(false);
    }
  }

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setError(null);
    setOpen(true);
  }

  function openEdit(template: Template) {
    setEditing(template);
    setForm({
      name: template.name,
      category: template.category,
      language: template.language,
      bodyText: template.bodyText,
      footerText: template.footerText ?? "",
      headerType: template.headerType ?? "text",
      headerContent: template.headerContent ?? "",
      buttonsText: buttonsToText(template.buttonsJson),
    });
    setError(null);
    setOpen(true);
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    setCreating(true);
    setError(null);
    setNotice(null);
    try {
      const payload = {
        ...form,
        name: normalizeTemplateName(form.name, true),
        buttons: parseButtons(form.buttonsText),
      };
      const response = await fetch(editing ? `/api/templates/${editing.id}` : "/api/templates", {
        method: editing ? "PATCH" : "POST",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        throw new Error(await readError(response, editing ? "Could not resubmit the template." : "Could not create the template."));
      }
      setOpen(false);
      setEditing(null);
      await load();
      setNotice(editing ? "Template resubmitted to Meta. The list is updated below." : "Template submitted to Meta. The list is updated below.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save the template.");
    } finally {
      setCreating(false);
    }
  }

  const busy = loading || syncing || creating;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[var(--t-3)]">Sync Meta templates and submit new ones for approval.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => void syncFromMeta()} disabled={busy}>
            {syncing ? "Syncing…" : "Sync from Meta"}
          </Button>
          <Button className="nx-icon-host" onClick={openCreate} disabled={busy}>
            <IconPlus /> Create template
          </Button>
        </div>
      </div>
      <select
        className="h-8 rounded-lg border px-2 text-sm"
        value={status}
        onChange={(e) => setStatus(e.target.value)}
        disabled={syncing || creating}
      >
        <option value="">All statuses</option>
        <option>APPROVED</option>
        <option>PENDING</option>
        <option>REJECTED</option>
        <option>PAUSED</option>
        <option>Draft</option>
      </select>
      {error && !open ? (
        <p className="rounded-lg border border-[var(--nx-error)]/30 bg-[var(--nx-error)]/8 p-3 text-sm text-[var(--nx-error)]">{error}</p>
      ) : null}
      {notice ? (
        <p className="rounded-lg border border-[var(--nx-success)]/30 bg-[var(--nx-success)]/8 p-3 text-sm text-[var(--nx-success)]">{notice}</p>
      ) : null}
      {loading ? <p className="text-sm text-muted-foreground">Loading templates…</p> : null}
      {!loading && templates.length === 0 ? (
        <p className="rounded-xl border bg-muted/40 p-4 text-sm text-muted-foreground">
          {status
            ? `No templates match the ${status} filter.`
            : "No templates yet. Sync from Meta or create a template to get started."}
        </p>
      ) : null}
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
              {template.status === "REJECTED" ? (
                <p className="mt-3 rounded-lg border border-[var(--nx-error)]/30 bg-[var(--nx-error)]/8 p-3 text-sm text-[var(--nx-error)]">
                  {formatRejectionReason(template.rejectionReason)}
                </p>
              ) : null}
              {EDITABLE_STATUSES.has(template.status) ? (
                <Button
                  className="mt-3"
                  variant="outline"
                  onClick={() => openEdit(template)}
                  disabled={busy}
                >
                  {template.status === "REJECTED" ? "Edit & Resubmit" : "Edit"}
                </Button>
              ) : null}
            </CardContent>
          </Card>
        ))}
      </div>
      {open ? (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm">
          <form
            className="grid max-h-[90vh] w-full max-w-3xl gap-4 overflow-y-auto rounded-xl border bg-[var(--m-scene)] p-5 shadow-[var(--m-raised-shadow)] md:grid-cols-2"
            onSubmit={save}
          >
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="tpl-name">Template name</Label>
                <Input
                  id="tpl-name"
                  placeholder="order_ready"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: normalizeTemplateName(e.target.value) })}
                  required
                  readOnly={Boolean(editing)}
                />
                <p className="text-xs text-muted-foreground">
                  {editing
                    ? "Meta locks the template name after it is created."
                    : "Lowercase letters, numbers, and underscores only — e.g. order_ready"}
                </p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tpl-category">Category</Label>
                <select
                  id="tpl-category"
                  className="h-8 w-full rounded-lg border px-2 text-sm"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                >
                  {TEMPLATE_CATEGORIES.map((category) => (
                    <option key={category.value} value={category.value}>{category.label}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tpl-language">Language</Label>
                {editing ? (
                  <Input id="tpl-language" value={form.language} readOnly />
                ) : (
                  <select
                    id="tpl-language"
                    className="h-8 w-full rounded-lg border px-2 text-sm"
                    value={form.language}
                    onChange={(e) => setForm({ ...form, language: e.target.value })}
                  >
                    {TEMPLATE_LANGUAGES.map((language) => (
                      <option key={language.value} value={language.value}>{language.label}</option>
                    ))}
                  </select>
                )}
                {editing ? (
                  <p className="text-xs text-muted-foreground">Meta locks the template language after it is created.</p>
                ) : null}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tpl-header">Header</Label>
                <Input
                  id="tpl-header"
                  placeholder="Optional header text"
                  value={form.headerContent}
                  onChange={(e) => setForm({ ...form, headerContent: e.target.value, headerType: "text" })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tpl-body">Message body</Label>
                <Textarea
                  id="tpl-body"
                  value={form.bodyText}
                  onChange={(e) => setForm({ ...form, bodyText: e.target.value })}
                  required
                />
                <p className="text-xs text-muted-foreground">Use {"{{1}}"}, {"{{2}}"} for variables</p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tpl-footer">Footer (optional)</Label>
                <Input
                  id="tpl-footer"
                  placeholder="Footer"
                  maxLength={60}
                  value={form.footerText}
                  onChange={(e) => setForm({ ...form, footerText: e.target.value })}
                />
                <p className="text-xs text-muted-foreground">Max 60 characters</p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tpl-buttons">Buttons (optional)</Label>
                <Input
                  id="tpl-buttons"
                  placeholder="Yes, No"
                  value={form.buttonsText}
                  onChange={(e) => setForm({ ...form, buttonsText: e.target.value })}
                />
                <p className="text-xs text-muted-foreground">Comma-separated quick reply labels</p>
              </div>
              {error ? <p className="text-sm text-[var(--nx-error)]">{error}</p> : null}
              <div className="flex gap-2">
                <Button type="submit" disabled={creating}>
                  {creating ? "Submitting…" : editing ? (editing.status === "REJECTED" ? "Edit & Resubmit" : "Save and resubmit") : "Submit to Meta"}
                </Button>
                <Button type="button" variant="outline" onClick={() => { setOpen(false); setEditing(null); }} disabled={creating}>Cancel</Button>
              </div>
            </div>
            <div className="rounded-xl bg-[#dfe4ea] p-4">
              <div className="ml-auto max-w-[90%] rounded-2xl bg-white p-3 text-sm text-[#111A24] shadow">
                {form.headerContent ? <p className="font-medium">{previewText(form.headerContent)}</p> : null}
                <p>{previewText(form.bodyText)}</p>
                {form.footerText ? <p className="mt-2 text-xs text-muted-foreground">{form.footerText}</p> : null}
              </div>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}

function previewText(text: string): string {
  const samples = sampleValuesFor(text);
  return text.replace(/\{\{(\d+)\}\}/g, (_, index: string) => samples[Number(index) - 1] ?? `Sample ${index}`);
}

function parseButtons(value: string): Array<{ type: string; text: string }> {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean)
    .map((text) => ({ type: "QUICK_REPLY", text }));
}

function buttonsToText(buttonsJson: string | null): string {
  if (!buttonsJson) return "";
  try {
    const parsed = JSON.parse(buttonsJson) as Array<{ text?: string }>;
    return parsed.map((item) => item.text).filter(Boolean).join(", ");
  } catch {
    return "";
  }
}

async function readError(response: Response, fallback: string): Promise<string> {
  try {
    const data = (await response.json()) as { error?: string };
    return data.error ?? fallback;
  } catch {
    return fallback;
  }
}
