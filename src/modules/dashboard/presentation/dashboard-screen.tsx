"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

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

  useEffect(() => {
    void fetch("/api/dashboard")
      .then(async (response) => {
        if (response.ok) setKpis(await response.json());
      })
      .catch(() => undefined);
  }, []);

  const cards = [
    ["Open conversations", kpis?.openConversations ?? "—"],
    ["Contacts", kpis?.totalContacts ?? "—"],
    ["Pipeline value", kpis ? `$${kpis.pipelineValue}` : "—"],
    ["Inbound / outbound", kpis ? `${kpis.inboundMessages} / ${kpis.outboundMessages}` : "—"],
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-[#2C3F5E]">Dashboard</h1>
      <div className="grid gap-4 md:grid-cols-4">
        {cards.map(([label, value]) => (
          <Card key={label}>
            <CardHeader>
              <CardTitle className="text-sm text-muted-foreground">{label}</CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-semibold text-[#2C3F5E]">{value}</CardContent>
          </Card>
        ))}
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Recent activity</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          {(kpis?.recentActivity ?? []).map((item) => (
            <p key={item.id}>{item.text} · {item.at}</p>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
