"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { IconSend } from "@/shared/ui/animated-icons";

interface Conversation {
  id: string;
  contactId: string;
  contactName: string | null;
  contactPhone: string;
  status: string;
  unreadCount: number;
  lastMessageText: string | null;
  lastCustomerMessageAt: string | null;
}
interface Message {
  id: string;
  senderType: string;
  contentType: string;
  contentText: string | null;
  mediaUrl: string | null;
  status: string;
  replyToWamid: string | null;
  createdAt: string;
}
interface QuickReply { id: string; title: string; body: string }

const FILTERS = ["all", "unassigned", "mine", "open", "pending", "closed"] as const;

function initials(name: string | null, phone: string) {
  const source = name?.trim() || phone;
  return source.slice(0, 2).toUpperCase();
}

export function InboxScreen() {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("all");
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [windowOpen, setWindowOpen] = useState(false);
  const [text, setText] = useState("");
  const [quickReplies, setQuickReplies] = useState<QuickReply[]>([]);
  const [templates, setTemplates] = useState<Array<{ name: string; language: string }>>([]);
  const [notes, setNotes] = useState<Array<{ noteText: string }>>([]);
  const [deals, setDeals] = useState<Array<{ title: string }>>([]);
  const [since, setSince] = useState(new Date(0).toISOString());

  const active = conversations.find((item) => item.id === activeId) ?? null;
  const countdown = useMemo(() => {
    if (!active?.lastCustomerMessageAt) return "No customer message yet";
    const remaining = 24 * 60 * 60 * 1000 - (Date.now() - new Date(active.lastCustomerMessageAt).getTime());
    if (remaining <= 0) return "24h window closed";
    const hours = Math.floor(remaining / 3600000);
    const minutes = Math.floor((remaining % 3600000) / 60000);
    return `${hours}h ${minutes}m left in window`;
  }, [active]);

  async function loadList() {
    const response = await fetch(`/api/inbox/conversations?filter=${filter}`);
    if (response.ok) setConversations(await response.json());
  }

  async function openThread(id: string) {
    setActiveId(id);
    const response = await fetch(`/api/inbox/conversations/${id}`);
    if (!response.ok) return;
    const data = (await response.json()) as { messages: Message[]; windowOpen: boolean; conversation: Conversation };
    setMessages(data.messages);
    setWindowOpen(data.windowOpen);
    const contact = await fetch(`/api/contacts/${data.conversation.contactId}`);
    if (contact.ok) {
      const detail = (await contact.json()) as { notes: Array<{ noteText: string }> };
      setNotes(detail.notes ?? []);
    }
    const dealRes = await fetch(`/api/deals?contactId=${data.conversation.contactId}`);
    if (dealRes.ok) setDeals(await dealRes.json());
  }

  useEffect(() => {
    void fetch(`/api/inbox/conversations?filter=${filter}`).then(async (response) => {
      if (response.ok) setConversations(await response.json());
    });
    void fetch("/api/inbox/quick-replies").then(async (res) => {
      if (res.ok) setQuickReplies(await res.json());
    });
    void fetch("/api/templates?status=APPROVED").then(async (res) => {
      if (res.ok) setTemplates(await res.json());
    });
  }, [filter]);

  useEffect(() => {
    const timer = setInterval(() => {
      void fetch(`/api/inbox/updates?since=${encodeURIComponent(since)}`)
        .then(async (res) => {
          if (!res.ok) return;
          const data = (await res.json()) as { serverTime: string };
          setSince(data.serverTime);
          await loadList();
          if (activeId) await openThread(activeId);
        })
        .catch(() => undefined);
    }, 4000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [since, activeId, filter]);

  async function send(event: FormEvent) {
    event.preventDefault();
    if (!activeId) return;
    await fetch(`/api/inbox/conversations/${activeId}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
    setText("");
    await openThread(activeId);
  }

  return (
    <div className="grid h-[calc(100vh-9rem)] min-h-[520px] grid-cols-1 gap-3 lg:grid-cols-[minmax(0,280px)_minmax(0,1fr)_minmax(0,260px)]">
      <aside className="nx-card overflow-auto rounded-[var(--m-radius)]">
        <div className="flex gap-1 overflow-x-auto border-b border-[var(--hairline)] p-2">
          {FILTERS.map((item) => (
            <button
              key={item}
              type="button"
              className={`rounded-full px-3 py-1 text-xs capitalize ${filter === item ? "bg-[var(--fill-subtle)]" : ""}`}
              onClick={() => setFilter(item)}
            >
              {item}
            </button>
          ))}
        </div>
        {conversations.length === 0 ? <p className="p-4 text-sm text-[var(--t-3)]">No conversations yet.</p> : null}
        {conversations.map((conversation) => (
          <button
            key={conversation.id}
            type="button"
            className="flex w-full items-start gap-3 border-b border-[var(--hairline)] px-3 py-3 text-left hover:bg-[var(--fill-subtle)]"
            onClick={() => void openThread(conversation.id)}
          >
            <span className="nx-icon-disc text-xs font-semibold">{initials(conversation.contactName, conversation.contactPhone)}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{conversation.contactName || conversation.contactPhone}</span>
              <span className="block truncate text-xs text-[var(--t-3)]">{conversation.lastMessageText}</span>
            </span>
            {conversation.unreadCount > 0 ? (
              <span className="rounded-full bg-[var(--nx-action)] px-2 py-0.5 text-[11px] text-white">{conversation.unreadCount}</span>
            ) : null}
          </button>
        ))}
      </aside>
      <section className="nx-card flex min-w-0 flex-col rounded-[var(--m-radius)]">
        <div className="border-b border-[var(--hairline)] p-3">
          <p className="font-medium">{active?.contactName || "Select a conversation"}</p>
          <p className="text-xs text-[var(--t-3)]">{countdown}</p>
          {!windowOpen && active ? (
            <p className="mt-1 text-xs text-[var(--nx-error)]">Session window closed. Send a template to re-open.</p>
          ) : null}
        </div>
        <div className="flex-1 space-y-2 overflow-auto p-3">
          {messages.map((message) => (
            <div
              key={message.id}
              className={`max-w-[80%] rounded-2xl px-3 py-2 text-sm ${
                message.senderType === "agent"
                  ? "ml-auto bg-[var(--nx-primary)] text-white"
                  : "bg-[var(--fill-subtle)] text-[var(--t-1)]"
              }`}
            >
              {message.replyToWamid ? <p className="text-xs opacity-70">Reply</p> : null}
              {message.mediaUrl ? <a href={message.mediaUrl} className="underline">Media</a> : null}
              <p>{message.contentText}</p>
              <p className="text-[10px] opacity-70">{message.status}</p>
            </div>
          ))}
        </div>
        <form className="space-y-2 border-t border-[var(--hairline)] p-3" onSubmit={send}>
          {text.startsWith("/") ? (
            <div className="rounded-lg border border-[var(--hairline)] p-2 text-sm">
              {quickReplies
                .filter((item) => item.title.includes(text.slice(1)) || item.body.includes(text.slice(1)))
                .map((item) => (
                  <button key={item.id} type="button" className="block" onClick={() => setText(item.body)}>
                    /{item.title}
                  </button>
                ))}
            </div>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Input className="min-w-0 flex-1" value={text} onChange={(e) => setText(e.target.value)} placeholder="Type a message or / for quick replies" disabled={!windowOpen} />
            <Button type="button" variant="outline" onClick={async () => {
              const res = await fetch("/api/ai/draft", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ prompt: text || messages.at(-1)?.contentText || "Draft a reply" }) });
              const data = (await res.json()) as { text?: string };
              if (data.text) setText(data.text);
            }}>Draft with AI</Button>
            <Button type="submit" className="nx-icon-host" disabled={!windowOpen}><IconSend /> Send</Button>
          </div>
          <div className="flex flex-wrap gap-2">
            <select
              className="h-11 rounded-lg border border-[var(--hairline)] bg-transparent px-2 text-sm"
              onChange={(e) => {
                if (!activeId || !e.target.value) return;
                void fetch(`/api/inbox/conversations/${activeId}/messages`, {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ type: "template", templateName: e.target.value, language: "en_US" }),
                }).then(() => openThread(activeId));
              }}
            >
              <option value="">Send template</option>
              {templates.map((template) => (
                <option key={template.name} value={template.name}>{template.name}</option>
              ))}
            </select>
            <Input
              type="file"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file || !activeId) return;
                const form = new FormData();
                form.set("file", file);
                void fetch(`/api/inbox/conversations/${activeId}/messages`, { method: "POST", body: form }).then(() => openThread(activeId));
              }}
            />
          </div>
        </form>
      </section>
      <aside className="nx-card overflow-auto rounded-[var(--m-radius)] p-4 text-sm">
        <h2 className="font-medium">Contact</h2>
        <p className="font-mono">{active?.contactPhone}</p>
        <h3 className="mt-3 font-medium">Notes</h3>
        {notes.map((note, index) => <p key={index}>{note.noteText}</p>)}
        <h3 className="mt-3 font-medium">Deals</h3>
        {deals.map((deal, index) => <p key={index}>{deal.title}</p>)}
      </aside>
    </div>
  );
}
