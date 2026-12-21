"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { IconPlus, IconTrash } from "@/shared/ui/animated-icons";

interface Tag { id: string; name: string; color: string }
interface Contact {
  id: string;
  phone: string;
  name: string | null;
  email: string | null;
  company: string | null;
  tags: Tag[];
}
interface Detail extends Contact {
  notes: Array<{ id: string; noteText: string; createdAt: string }>;
  customValues: Record<string, string>;
}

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
  const [form, setForm] = useState({ phone: "", name: "", email: "", company: "" });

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

  async function createContact(event: FormEvent) {
    event.preventDefault();
    await fetch("/api/contacts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    setForm({ phone: "", name: "", email: "", company: "" });
    await load();
  }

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

      <form className="grid gap-2 md:grid-cols-5" onSubmit={createContact}>
        <Input placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required />
        <Input placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <Input placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <Input placeholder="Company" value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} />
        <Button type="submit" className="nx-icon-host"><IconPlus /> Add contact</Button>
      </form>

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
        <table className="w-full min-w-[640px] text-sm">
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
                <td className="p-3">{contact.tags.map((tag) => tag.name).join(", ") || "—"}</td>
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

      {detail ? (
        <div className="nx-drawer fixed inset-y-0 right-0 z-20 w-full max-w-md overflow-auto p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold">{detail.name || detail.phone}</h2>
            <Button variant="ghost" onClick={() => setDetail(null)}>Close</Button>
          </div>
          <p className="font-mono text-sm">{detail.phone}</p>
          <p className="text-sm text-muted-foreground">{detail.email}</p>
          <h3 className="mt-4 font-medium">Tags</h3>
          <p className="text-sm">{detail.tags.map((tag) => tag.name).join(", ") || "None"}</p>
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
