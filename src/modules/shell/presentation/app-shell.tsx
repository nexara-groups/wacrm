"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bot,
  Inbox,
  LayoutDashboard,
  Megaphone,
  Settings,
  Users,
  Kanban,
  FileText,
  Sparkles,
  CreditCard,
  Code2,
  Menu,
} from "lucide-react";
import { NexaraLogo } from "@/components/brand/nexara-logo";
import { AppearancePicker } from "./appearance-picker";

const GROUPS = [
  {
    label: "Workspace",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { href: "/inbox", label: "Inbox", icon: Inbox },
      { href: "/contacts", label: "Contacts", icon: Users },
      { href: "/deals", label: "Deals", icon: Kanban },
    ],
  },
  {
    label: "Messaging",
    items: [
      { href: "/templates", label: "Templates", icon: FileText },
      { href: "/broadcasts", label: "Broadcasts", icon: Megaphone },
      { href: "/automations", label: "Automations", icon: Bot },
      { href: "/ai-agent", label: "AI Agent", icon: Sparkles },
    ],
  },
  {
    label: "Configuration",
    items: [
      { href: "/settings/whatsapp", label: "WhatsApp Setup", icon: Settings },
      { href: "/settings/billing", label: "Billing", icon: CreditCard },
      { href: "/settings/developers", label: "Developers", icon: Code2 },
      { href: "/admin", label: "Admin", icon: Settings },
    ],
  },
];

const TITLES: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/inbox": "Inbox",
  "/contacts": "Contacts",
  "/deals": "Deals",
  "/templates": "Templates",
  "/broadcasts": "Broadcasts",
  "/automations": "Automations",
  "/flows": "Flows",
  "/ai-agent": "AI Agent",
  "/settings/whatsapp": "WhatsApp Setup",
  "/settings/billing": "Billing",
  "/settings/developers": "Developers",
  "/admin": "Admin",
};

const MOBILE = [
  { href: "/dashboard", label: "Home", icon: LayoutDashboard },
  { href: "/inbox", label: "Inbox", icon: Inbox },
  { href: "/contacts", label: "Contacts", icon: Users },
  { href: "/deals", label: "Deals", icon: Kanban },
  { href: "/settings/whatsapp", label: "Setup", icon: Settings },
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [userLabel, setUserLabel] = useState("Workspace");
  const title = useMemo(() => TITLES[pathname] ?? "Nexara WACRM", [pathname]);

  useEffect(() => {
    void fetch("/api/inbox/conversations?filter=all")
      .then(async (res) => {
        if (!res.ok) return;
        const rows = (await res.json()) as Array<{ unreadCount?: number }>;
        setUnread(rows.reduce((sum, row) => sum + (row.unreadCount ?? 0), 0));
      })
      .catch(() => undefined);
    void fetch("/api/auth/me")
      .then(async (res) => {
        if (!res.ok) return;
        const data = (await res.json()) as { user?: { email?: string; displayName?: string } };
        setUserLabel(data.user?.displayName || data.user?.email || "Workspace");
      })
      .catch(() => undefined);
  }, [pathname]);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  const nav = (
    <>
      <div className="flex items-center gap-3 border-b border-[var(--hairline)] px-5 py-5">
        <NexaraLogo className="size-9" />
        <div>
          <p className="text-[11px] tracking-[0.22em] text-[var(--t-2)] uppercase">Nexara</p>
          <p className="nx-display text-lg font-semibold">WACRM</p>
        </div>
      </div>
      <nav className="flex flex-1 flex-col gap-5 overflow-auto p-3">
        {GROUPS.map((group) => (
          <div key={group.label}>
            <p className="mb-2 px-3 text-[11px] tracking-[0.16em] text-[var(--t-3)] uppercase">{group.label}</p>
            <div className="flex flex-col gap-1">
              {group.items.map((item) => {
                const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    data-active={active}
                    className="nx-nav-item"
                    onClick={() => setOpen(false)}
                  >
                    <Icon className="size-4" />
                    <span className="flex-1">{item.label}</span>
                    {item.href === "/inbox" && unread > 0 ? (
                      <span className="rounded-full bg-[var(--nx-action)] px-2 py-0.5 text-[11px] text-white">{unread}</span>
                    ) : null}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
      <div className="border-t border-[var(--hairline)] p-4">
        <p className="mb-2 truncate text-sm text-[var(--t-2)]">{userLabel}</p>
        <button type="button" className="nx-btn-primary w-full px-3 py-2 text-sm" onClick={() => void logout()}>
          Sign out
        </button>
      </div>
    </>
  );

  return (
    <div className="nx-shell">
      <aside className="nx-sidebar">{nav}</aside>
      <aside className="nx-drawer" data-open={open}>
        {nav}
      </aside>
      {open ? <button type="button" className="fixed inset-0 z-30 bg-black/30 lg:hidden" aria-label="Close menu" onClick={() => setOpen(false)} /> : null}
      <div className="nx-main">
        <header className="nx-titlebar">
          <div className="flex min-w-0 items-center gap-3">
            <button type="button" className="inline-flex size-11 items-center justify-center rounded-full border border-[var(--hairline)] lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu">
              <Menu className="size-4" />
            </button>
            <div className="min-w-0">
              <p className="text-[11px] tracking-[0.16em] text-[var(--t-3)] uppercase">Nexara WACRM</p>
              <h1 className="truncate text-xl font-semibold">{title}</h1>
            </div>
          </div>
          <AppearancePicker />
        </header>
        <main className="nx-content">{children}</main>
      </div>
      <nav className="nx-bottom-nav">
        {MOBILE.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link key={item.href} href={item.href} data-active={active} className={`flex flex-col items-center justify-center gap-1 text-[11px] ${active ? "text-[var(--t-1)]" : "text-[var(--t-3)]"}`}>
              <Icon className="size-4" />
              {item.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
