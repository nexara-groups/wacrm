"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { IconPlus, IconTrash } from "@/shared/ui/animated-icons";
import { COUNTRY_CODES, combineCountryCodeAndPhone, splitE164 } from "../domain/phone";

interface Tag { id: string; name: string; color: string }
interface Contact {
  id: string;
  phone: string;
  name: string | null;
  email: string | null;
  company: string | null;
  optedOut: boolean;
  tags: Tag[];
}
interface Detail extends Contact {
  notes: Array<{ id: string; noteText: string; createdAt: string }>;
  customValues: Record<string, string>;
}

interface ContactForm {
  countryCode: string;
  customCode: string;
  phone: string;
  name: string;
  email: string;
  optedOut: boolean;
  tags: string[];
}

const EMPTY_FORM: ContactForm = {
  countryCode: "+91",
  customCode: "",
  phone: "",
  name: "",
  email: "",
  optedOut: false,
  tags: [],
};

export function ContactsScreen() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [search, setSearch] = useState("");
  const [tagId, setTagId] = useState<string | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [deals, setDeals] = useState<Array<{ id: string; title: string; value: number }>>([]);
  const [note, setNote] = useState("");
  const [csv, setCsv] = useState("");
  const [summary, setSummary] = useState<string | null>(null);
  const [editor, setEditor] = useState<"create" | Contact | null>(null);
  const [form, setForm] = useState<ContactForm>(EMPTY_FORM);
  const [tagDraft, setTagDraft] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function load() {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (tagId) params.set("tagId", tagId);
    const [contactRes, tagRes] = await Promise.all([
      fetch(`/api/contacts?${params}`),
      fetch("/api/contacts/tags"),
    ]);
    if (contactRes.ok) setContacts(await contactRes.json());
    if (tagRes.ok) setTags(await tagRes.json());
  }

  useEffect(() => {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (tagId) params.set("tagId", tagId);
    void Promise.all([fetch(`/api/contacts?${params}`), fetch("/api/contacts/tags")]).then(async ([contactRes, tagRes]) => {
      if (contactRes.ok) setContacts(await contactRes.json());
      if (tagRes.ok) setTags(await tagRes.json());
    });
  }, [search, tagId]);

  async function openDetail(id: string) {
    const response = await fetch(`/api/contacts/${id}`);
    if (!response.ok) return;
    const data = (await response.json()) as Detail;
    setDetail(data);
    const dealRes = await fetch(`/api/deals?contactId=${id}`);
    if (dealRes.ok) setDeals(await dealRes.json());
  }

  function openCreate() {
    setEditor("create");
    setForm(EMPTY_FORM);
    setTagDraft("");
    setFormError(null);
  }

  function openEdit(contact: Contact) {
    const split = splitE164(contact.phone);
    const known = COUNTRY_CODES.some((item) => item.code === split.countryCode);
    setEditor(contact);
    setForm({
      countryCode: known ? split.countryCode : "custom",
      customCode: known ? "" : split.countryCode,
      phone: split.local,
      name: contact.name ?? "",
      email: contact.email ?? "",
      optedOut: contact.optedOut,
      tags: contact.tags.map((tag) => tag.name),
    });
    setTagDraft("");
    setFormError(null);
  }

  function addTag(name: string) {
    const trimmed = name.trim();
    if (!trimmed) return;
    setForm((current) =>
      current.tags.some((tag) => tag.toLowerCase() === trimmed.toLowerCase())
        ? current
        : { ...current, tags: [...current.tags, trimmed] },
    );
    setTagDraft("");
  }

  async function saveContact(event: FormEvent) {
    event.preventDefault();
    setFormError(null);
    const name = form.name.trim();
    if (!name) {
      setFormError("Contact name is required.");
      return;
    }
    const countryCode = form.countryCode === "custom" ? form.customCode : form.countryCode;
    try {
      combineCountryCodeAndPhone(countryCode, form.phone);
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : "Enter a valid phone number.");
      return;
    }
    setSaving(true);
    try {
      const editing = editor && editor !== "create" ? editor : null;
      const response = await fetch(editing ? `/api/contacts/${editing.id}` : "/api/contacts", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          countryCode,
          phone: form.phone,
          email: form.email.trim() || null,
          optedOut: form.optedOut,
          tags: form.tags,
        }),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error ?? "Could not save the contact.");
      }
      const saved = (await response.json()) as Contact;
      setContacts((current) => {
        const next = current.filter((item) => item.id !== saved.id);
        return [saved, ...next];
      });
      setEditor(null);
      await load();
      if (detail?.id === saved.id) await openDetail(saved.id);
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : "Could not save the contact.");
    } finally {
      setSaving(false);
    }
  }

  const preview = useMemo(() => {
    const countryCode = form.countryCode === "custom" ? form.customCode : form.countryCode;
    try {
      return combineCountryCodeAndPhone(countryCode, form.phone);
    } catch {
      return "Enter a country code and local number";
    }
  }, [form.countryCode, form.customCode, form.phone]);

  const allSelected = useMemo(
    () => contacts.length > 0 && selected.length === contacts.length,
    [contacts, selected],
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[var(--t-3)]">Search, tag, import, and open a contact drawer.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => { window.location.href = "/api/contacts/export"; }}>
            Export CSV
          </Button>
          <Button className="nx-icon-host" onClick={openCreate}>
            <IconPlus /> Create contact
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <Input className="max-w-sm" placeholder="Search name, phone, email" value={search} onChange={(e) => setSearch(e.target.value)} />
        <button type="button" onClick={() => setTagId(null)}>
          <Badge variant={tagId ? "outline" : "default"}>All</Badge>
        </button>
        {tags.map((tag) => (
          <button key={tag.id} type="button" onClick={() => setTagId(tag.id)}>
            <Badge variant={tagId === tag.id ? "default" : "outline"}>{tag.name}</Badge>
          </button>
        ))}
      </div>

      {selected.length > 0 ? (
        <div className="flex gap-2">
          <Button
            variant="destructive"
            className="nx-icon-host"
            onClick={async () => {
              await fetch("/api/contacts/bulk", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action: "delete", ids: selected }),
              });
              setSelected([]);
              await load();
            }}
          >
            <IconTrash /> Delete selected
          </Button>
          {tags[0] ? (
            <Button
              variant="outline"
              onClick={async () => {
                await fetch("/api/contacts/bulk", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ action: "tag", ids: selected, tagId: tags[0]!.id }),
                });
                await load();
              }}
            >
              Tag with {tags[0].name}
            </Button>
          ) : null}
        </div>
      ) : null}

      <div className="nx-card nx-table-wrap">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="bg-muted/50 text-left">
            <tr>
              <th className="p-3">
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={(e) => setSelected(e.target.checked ? contacts.map((c) => c.id) : [])}
                />
              </th>
              <th className="p-3">Name</th>
              <th className="p-3">Phone</th>
              <th className="p-3">Tags</th>
              <th className="p-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {contacts.map((contact) => (
              <tr key={contact.id} className="border-t">
                <td className="p-3">
                  <input
                    type="checkbox"
                    checked={selected.includes(contact.id)}
                    onChange={(e) =>
                      setSelected((current) =>
                        e.target.checked ? [...current, contact.id] : current.filter((id) => id !== contact.id),
                      )
                    }
                  />
                </td>
                <td className="p-3">
                  <button type="button" className="text-[var(--nx-action)] underline" onClick={() => void openDetail(contact.id)}>
                    {contact.name || "Unnamed"}
                  </button>
                </td>
                <td className="p-3 font-mono">{contact.phone}</td>
                <td className="p-3">
                  <div className="flex flex-wrap gap-1">
                    {contact.tags.length === 0 ? <span className="text-muted-foreground">—</span> : null}
                    {contact.tags.map((tag) => (
                      <Badge key={tag.id} variant="outline">{tag.name}</Badge>
                    ))}
                  </div>
                </td>
                <td className="p-3">
                  <Button variant="outline" size="sm" onClick={() => openEdit(contact)}>Edit</Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>CSV import</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <textarea
            className="min-h-24 w-full rounded-lg border p-2 text-sm"
            placeholder="phone,name,email,company"
            value={csv}
            onChange={(e) => setCsv(e.target.value)}
          />
          <Button
            onClick={async () => {
              const response = await fetch("/api/contacts/import", { method: "POST", body: csv });
              const data = (await response.json()) as { created?: number; updated?: number; skipped?: number };
              setSummary(`Created ${data.created ?? 0}, updated ${data.updated ?? 0}, skipped ${data.skipped ?? 0}`);
              await load();
            }}
          >
            Import CSV
          </Button>
          {summary ? <p className="text-sm">{summary}</p> : null}
        </CardContent>
      </Card>

      {editor ? (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm">
          <form
            className="grid w-full max-w-lg gap-3 rounded-xl border bg-[var(--m-scene)] p-5 shadow-[var(--m-raised-shadow)]"
            onSubmit={saveContact}
          >
            <h2 className="text-lg font-semibold">{editor === "create" ? "Create contact" : "Edit contact"}</h2>
            <div className="space-y-1.5">
              <Label htmlFor="contact-name">Name</Label>
              <Input id="contact-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="grid gap-2 md:grid-cols-[160px_1fr]">
              <div className="space-y-1.5">
                <Label htmlFor="contact-cc">Country code</Label>
                <select
                  id="contact-cc"
                  className="h-8 w-full rounded-lg border px-2 text-sm"
                  value={form.countryCode}
                  onChange={(e) => setForm({ ...form, countryCode: e.target.value })}
                >
                  {COUNTRY_CODES.map((item) => (
                    <option key={item.code} value={item.code}>{item.label}</option>
                  ))}
                  <option value="custom">Custom</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="contact-phone">Phone number</Label>
                <Input
                  id="contact-phone"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  required
                />
              </div>
            </div>
            {form.countryCode === "custom" ? (
              <div className="space-y-1.5">
                <Label htmlFor="contact-custom-cc">Custom country code</Label>
                <Input
                  id="contact-custom-cc"
                  placeholder="+91"
                  value={form.customCode}
                  onChange={(e) => setForm({ ...form, customCode: e.target.value })}
                />
              </div>
            ) : null}
            <p className="text-xs text-muted-foreground">E.164 preview: <span className="font-mono">{preview}</span></p>
            <div className="space-y-1.5">
              <Label htmlFor="contact-email">Email</Label>
              <Input id="contact-email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.optedOut}
                onChange={(e) => setForm({ ...form, optedOut: e.target.checked })}
              />
              Opted out of broadcasts
            </label>
            <div className="space-y-1.5">
              <Label htmlFor="contact-tags">Tags</Label>
              <div className="flex flex-wrap gap-1">
                {form.tags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setForm({ ...form, tags: form.tags.filter((item) => item !== tag) })}
                  >
                    <Badge>{tag} ×</Badge>
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-1">
                {tags
                  .filter((tag) => !form.tags.some((item) => item.toLowerCase() === tag.name.toLowerCase()))
                  .map((tag) => (
                    <button key={tag.id} type="button" onClick={() => addTag(tag.name)}>
                      <Badge variant="outline">{tag.name}</Badge>
                    </button>
                  ))}
              </div>
              <div className="flex gap-2">
                <Input
                  id="contact-tags"
                  placeholder="Type a tag and press Enter"
                  value={tagDraft}
                  onChange={(e) => setTagDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addTag(tagDraft);
                    }
                  }}
                />
                <Button type="button" variant="outline" onClick={() => addTag(tagDraft)}>Add</Button>
              </div>
            </div>
            {formError ? <p className="text-sm text-[var(--nx-error)]">{formError}</p> : null}
            <div className="flex gap-2">
              <Button type="submit" disabled={saving}>{saving ? "Saving…" : "Save contact"}</Button>
              <Button type="button" variant="outline" onClick={() => setEditor(null)} disabled={saving}>Cancel</Button>
            </div>
          </form>
        </div>
      ) : null}

      {detail ? (
        <div className="nx-drawer fixed inset-y-0 right-0 z-20 w-full max-w-md overflow-auto p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold">{detail.name || detail.phone}</h2>
            <Button variant="ghost" onClick={() => setDetail(null)}>Close</Button>
          </div>
          <p className="font-mono text-sm">{detail.phone}</p>
          <p className="text-sm text-muted-foreground">{detail.email}</p>
          <h3 className="mt-4 font-medium">Tags</h3>
          <div className="flex flex-wrap gap-1">
            {detail.tags.map((tag) => <Badge key={tag.id} variant="outline">{tag.name}</Badge>)}
            {detail.tags.length === 0 ? <p className="text-sm">None</p> : null}
          </div>
          <h3 className="mt-4 font-medium">Notes</h3>
          <ul className="space-y-1 text-sm">
            {detail.notes.map((item) => (
              <li key={item.id}>{item.noteText}</li>
            ))}
          </ul>
          <form
            className="mt-2 flex gap-2"
            onSubmit={async (event) => {
              event.preventDefault();
              await fetch(`/api/contacts/${detail.id}/notes`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ noteText: note }),
              });
              setNote("");
              await openDetail(detail.id);
            }}
          >
            <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a note" />
            <Button type="submit">Save</Button>
          </form>
          <h3 className="mt-4 font-medium">Linked deals</h3>
          <ul className="text-sm">
            {deals.map((deal) => (
              <li key={deal.id}>{deal.title} · {deal.value}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
