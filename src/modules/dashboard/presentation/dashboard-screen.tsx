"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  IconBroadcasts,
  IconChevron,
  IconContacts,
  IconDeals,
  IconInbox,
  IconMessages,
  IconWhatsApp,
} from "@/shared/ui/animated-icons";

interface Kpis {
  openConversations: number;
  totalContacts: number;
  pipelineValue: number;
  inboundMessages: number;
  outboundMessages: number;
  recentActivity: Array<{ id: string; text: string; at: string }>;
}

export function DashboardScreen() {
  const [kpis, setKpis] = useState<Kpis | null>(null);
  const [canManageBroadcasts, setCanManageBroadcasts] = useState(false);

  useEffect(() => {
    void fetch("/api/dashboard")
      .then(async (response) => {
        if (response.ok) setKpis(await response.json());
      })
      .catch(() => undefined);
    void fetch("/api/auth/me")
      .then(async (response) => {
        if (!response.ok) return;
        const data = (await response.json()) as { permissions?: string[] };
        setCanManageBroadcasts(Boolean(data.permissions?.includes("broadcasts:manage")));
      })
      .catch(() => undefined);
  }, []);

  const cards = [
    { label: "Open conversations", value: kpis?.openConversations ?? "—", icon: IconInbox },
    { label: "Contacts", value: kpis?.totalContacts ?? "—", icon: IconContacts },
    { label: "Pipeline value", value: kpis ? `₹${kpis.pipelineValue}` : "—", icon: IconDeals },
    { label: "Inbound / outbound", value: kpis ? `${kpis.inboundMessages} / ${kpis.outboundMessages}` : "—", icon: IconMessages },
  ];

  const actions = [
    { href: "/inbox", label: "Open inbox", icon: IconInbox },
    ...(canManageBroadcasts ? [{ href: "/broadcasts", label: "Create broadcast", icon: IconBroadcasts }] : []),
    { href: "/settings/whatsapp", label: "WhatsApp setup", icon: IconWhatsApp },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Card key={card.label} className="nx-card nx-kpi-card rounded-[var(--m-radius)]">
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-sm text-[var(--t-3)]">{card.label}</CardTitle>
                <span className="nx-icon-disc"><Icon /></span>
              </CardHeader>
              <CardContent className="nx-kpi text-3xl font-semibold">{card.value}</CardContent>
            </Card>
          );
        })}
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,0.8fr)]">
        <Card className="nx-card rounded-[var(--m-radius)]">
          <CardHeader>
            <CardTitle>Recent activity</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {(kpis?.recentActivity ?? []).length === 0 ? (
              <p className="text-[var(--t-3)]">No activity yet. Connect WhatsApp and start a conversation.</p>
            ) : (
              (kpis?.recentActivity ?? []).map((item) => (
                <p key={item.id}>{item.text} · {item.at}</p>
              ))
            )}
          </CardContent>
        </Card>
        <div className="grid gap-3">
          {actions.map((action) => {
            const Icon = action.icon;
            return (
              <Link key={action.href} href={action.href} className="nx-card nx-quick-action flex items-center gap-3 rounded-[var(--m-radius)] px-4 py-4 text-sm font-medium">
                <span className="nx-icon-disc"><Icon /></span>
                <span className="flex-1">{action.label}</span>
                <IconChevron />
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
