"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { IconPlus, IconSend } from "@/shared/ui/animated-icons";
import {
  beginTextSend,
  createPendingOutbound,
  markPendingFailed,
  reconcilePendingSuccess,
  restoreFailedComposerText,
  visibleThreadMessages,
  type ComposerMessage,
  type PendingOutbound,
} from "../domain/composer-send";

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
type Message = ComposerMessage;
interface QuickReply { id: string; title: string; body: string }
interface ContactOption {
  id: string;
  name: string | null;
  phone: string;
  tags: Array<{ id: string; name: string }>;
}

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
  const [pending, setPending] = useState<PendingOutbound[]>([]);
  const [windowOpen, setWindowOpen] = useState(false);
  const [text, setText] = useState("");
  const [quickReplies, setQuickReplies] = useState<QuickReply[]>([]);
  const [templates, setTemplates] = useState<Array<{ name: string; language: string }>>([]);
  const [notes, setNotes] = useState<Array<{ noteText: string }>>([]);
  const [deals, setDeals] = useState<Array<{ title: string }>>([]);
  const [since, setSince] = useState(new Date(0).toISOString());
  const [pickerOpen, setPickerOpen] = useState(false);
  const [contactQuery, setContactQuery] = useState("");
  const [contacts, setContacts] = useState<ContactOption[]>([]);
  const [composerError, setComposerError] = useState<string | null>(null);
  const [pickerError, setPickerError] = useState<string | null>(null);
  const composerRef = useRef<HTMLInputElement>(null);
  const textRef = useRef(text);
  const activeIdRef = useRef(activeId);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    textRef.current = text;
  }, [text]);

  useEffect(() => {
    activeIdRef.current = activeId;
  }, [activeId]);

  const active = conversations.find((item) => item.id === activeId) ?? null;
  const threadMessages = visibleThreadMessages(messages, pending, activeId);
  const countdown = useMemo(() => {
    if (!active?.lastCustomerMessageAt) return "No customer message yet";
    const remaining = 24 * 60 * 60 * 1000 - (Date.now() - new Date(active.lastCustomerMessageAt).getTime());
    if (remaining <= 0) return "24h window closed";
    const hours = Math.floor(remaining / 3600000);
    const minutes = Math.floor((remaining % 3600000) / 60000);
    return `${hours}h ${minutes}m left in window`;
  }, [active]);

  const visibleContacts = useMemo(() => {
    const query = contactQuery.trim().toLowerCase();
    if (!query) return contacts;
    return contacts.filter((contact) =>
      [contact.name ?? "", contact.phone, ...contact.tags.map((tag) => tag.name)]
        .join(" ")
        .toLowerCase()
        .includes(query),
    );
  }, [contacts, contactQuery]);

  async function loadList() {
    const response = await fetch(`/api/inbox/conversations?filter=${filter}`);
    if (response.ok) setConversations(await response.json());
  }

  async function openThread(id: string) {
    activeIdRef.current = id;
    setActiveId(id);
    if (id !== activeId) setComposerError(null);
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

  async function openPicker() {
    setPickerOpen(true);
    setPickerError(null);
    setContactQuery("");
    const response = await fetch("/api/contacts");
    if (!response.ok) {
      setPickerError("Could not load contacts.");
      return;
    }
    setContacts(await response.json());
  }

  async function startConversation(contactId: string) {
    setPickerError(null);
    const response = await fetch("/api/inbox/conversations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contactId }),
    });
    if (!response.ok) {
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      setPickerError(data.error ?? "Could not open a conversation for this contact.");
      return;
    }
    const conversation = (await response.json()) as Conversation;
    setPickerOpen(false);
    await loadList();
    await openThread(conversation.id);
    requestAnimationFrame(() => composerRef.current?.focus());
  }

  function writeComposer(next: string) {
    textRef.current = next;
    setText(next);
  }

  async function postMessage(conversationId: string, body: BodyInit, headers?: HeadersInit) {
    const response = await fetch(`/api/inbox/conversations/${conversationId}/messages`, {
      method: "POST",
      headers,
      body,
    });
    if (!response.ok) {
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      return { ok: false as const, error: data.error ?? "Could not send the message." };
    }
    return { ok: true as const, message: (await response.json()) as Message };
  }

  async function finishSend(
    conversationId: string,
    pendingItem: PendingOutbound,
    result: { ok: true; message: Message } | { ok: false; error: string },
    failedText?: string,
  ) {
    if (!result.ok) {
      const restoreText =
        Boolean(failedText) && activeIdRef.current === conversationId && !textRef.current.trim();
      setPending((items) =>
        restoreText
          ? items.filter((item) => item.id !== pendingItem.id)
          : items.map((item) => (item.id === pendingItem.id ? markPendingFailed(item, result.error) : item)),
      );
      if (activeIdRef.current === conversationId) {
        setComposerError(result.error);
        if (failedText) writeComposer(restoreFailedComposerText(textRef.current, failedText));
      }
      return;
    }
    setPending((items) => items.filter((item) => item.id !== pendingItem.id));
    if (activeIdRef.current === conversationId) {
      setMessages((current) => reconcilePendingSuccess(current, [], pendingItem.id, result.message).messages);
      void loadList();
    }
  }

  async function sendPayload(
    conversationId: string,
    body: BodyInit,
    pendingItem: PendingOutbound,
    headers?: HeadersInit,
    failedText?: string,
  ) {
    setComposerError(null);
    setPending((items) => [...items, pendingItem]);
    const result = await postMessage(conversationId, body, headers);
    await finishSend(conversationId, pendingItem, result, failedText);
  }

  async function send(event: FormEvent) {
    event.preventDefault();
    const conversationId = activeIdRef.current;
    const started = conversationId ? beginTextSend({ conversationId, text: textRef.current }) : null;
    if (!conversationId || !started) return;
    writeComposer(started.nextText);
    await sendPayload(
      conversationId,
      JSON.stringify({ text: started.payload }),
      started.pending,
      { "Content-Type": "application/json" },
      started.payload,
    );
  }

  return (
    <div className="grid h-[calc(100vh-9rem)] min-h-[520px] grid-cols-1 gap-3 lg:grid-cols-[minmax(0,280px)_minmax(0,1fr)_minmax(0,260px)]">
      <aside className="nx-card overflow-auto rounded-[var(--m-radius)]">
        <div className="flex items-center justify-between gap-2 border-b border-[var(--hairline)] p-2">
          <Button size="sm" className="nx-icon-host" onClick={() => void openPicker()}>
            <IconPlus /> New Message
          </Button>
        </div>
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
          {threadMessages.map((message) => (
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
              {message.status === "failed" && message.errorMessage ? (
                <p className="mt-1 text-[11px] text-[var(--nx-error)]">{message.errorMessage}</p>
              ) : null}
            </div>
          ))}
        </div>
        <form className="space-y-2 border-t border-[var(--hairline)] p-3" onSubmit={send}>
          {text.startsWith("/") ? (
            <div className="rounded-lg border border-[var(--hairline)] p-2 text-sm">
              {quickReplies
                .filter((item) => item.title.includes(text.slice(1)) || item.body.includes(text.slice(1)))
                .map((item) => (
                  <button key={item.id} type="button" className="block" onClick={() => writeComposer(item.body)}>
                    /{item.title}
                  </button>
                ))}
            </div>
          ) : null}
          {composerError ? (
            <p className="rounded-lg border border-[var(--nx-error)]/30 bg-[var(--nx-error)]/8 p-2 text-sm text-[var(--nx-error)]">{composerError}</p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Input
              ref={composerRef}
              className="min-w-0 flex-1"
              value={text}
              onChange={(e) => writeComposer(e.target.value)}
              placeholder="Type a message or / for quick replies"
              disabled={!active}
            />
            <Button type="button" variant="outline" onClick={async () => {
              const res = await fetch("/api/ai/draft", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ prompt: text || messages.at(-1)?.contentText || "Draft a reply" }) });
              const data = (await res.json()) as { text?: string; error?: string };
              if (!res.ok) {
                setComposerError(data.error ?? "Could not draft a reply.");
                return;
              }
              if (data.text) writeComposer(data.text);
            }}>Draft with AI</Button>
            <Button type="submit" className="nx-icon-host" disabled={!active}><IconSend /> Send</Button>
          </div>
          <div className="flex flex-wrap gap-2">
            <select
              className="h-11 rounded-lg border border-[var(--hairline)] bg-transparent px-2 text-sm"
              onChange={(e) => {
                const conversationId = activeIdRef.current;
                if (!conversationId || !e.target.value) return;
                const templateName = e.target.value;
                e.target.value = "";
                void sendPayload(
                  conversationId,
                  JSON.stringify({ type: "template", templateName, language: "en_US" }),
                  createPendingOutbound({
                    conversationId,
                    contentType: "template",
                    contentText: templateName,
                  }),
                  { "Content-Type": "application/json" },
                );
              }}
            >
              <option value="">Send template</option>
              {templates.map((template) => (
                <option key={template.name} value={template.name}>{template.name}</option>
              ))}
            </select>
            <Input
              ref={fileRef}
              type="file"
              onChange={(e) => {
                const conversationId = activeIdRef.current;
                const file = e.target.files?.[0];
                if (!file || !conversationId) return;
                const form = new FormData();
                form.set("file", file);
                if (fileRef.current) fileRef.current.value = "";
                void sendPayload(
                  conversationId,
                  form,
                  createPendingOutbound({
                    conversationId,
                    contentType: file.type.startsWith("image/") ? "image" : "document",
                    contentText: file.name,
                  }),
                );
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
      {pickerOpen ? (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-xl border bg-[var(--m-scene)] p-5 shadow-[var(--m-raised-shadow)]">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-semibold">New message</h2>
              <Button variant="ghost" onClick={() => setPickerOpen(false)}>Close</Button>
            </div>
            <Input
              placeholder="Search name, phone, or tag"
              value={contactQuery}
              onChange={(e) => setContactQuery(e.target.value)}
            />
            {pickerError ? <p className="mt-2 text-sm text-[var(--nx-error)]">{pickerError}</p> : null}
            <div className="mt-3 max-h-80 overflow-auto">
              {visibleContacts.length === 0 ? <p className="text-sm text-muted-foreground">No contacts match.</p> : null}
              {visibleContacts.map((contact) => (
                <button
                  key={contact.id}
                  type="button"
                  className="flex w-full flex-col gap-1 border-b border-[var(--hairline)] px-2 py-3 text-left hover:bg-[var(--fill-subtle)]"
                  onClick={() => void startConversation(contact.id)}
                >
                  <span className="font-medium">{contact.name || contact.phone}</span>
                  <span className="font-mono text-xs text-muted-foreground">{contact.phone}</span>
                  <span className="flex flex-wrap gap-1">
                    {contact.tags.map((tag) => <Badge key={tag.id} variant="outline">{tag.name}</Badge>)}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
