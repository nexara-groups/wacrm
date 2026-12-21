"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function AdminScreen() {
  const [data, setData] = useState<{ tenants: Array<{ id: string; name: string; balance: number }>; stats: { tenants: number; users: number; messages: number } } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void fetch("/api/admin").then(async (res) => {
      const json = await res.json();
      if (!res.ok) setError(json.error ?? "Admin access required");
      else setData(json);
    });
  }, []);

  if (error) return <p>{error}</p>;

  return (
    <div className="space-y-4">
      <p className="text-[var(--t-3)]">Tenant overview, credit adjustments, and system stats.</p>
      <p>Tenants {data?.stats.tenants ?? 0} · Users {data?.stats.users ?? 0} · Messages {data?.stats.messages ?? 0}</p>
      {data?.tenants.map((tenant) => (
        <Card key={tenant.id}>
          <CardHeader><CardTitle>{tenant.name}</CardTitle></CardHeader>
          <CardContent className="flex gap-2">
            <span>₹{tenant.balance}</span>
            <Input id={`amt-${tenant.id}`} defaultValue="50" className="max-w-24" />
            <Button onClick={async () => {
              const input = document.getElementById(`amt-${tenant.id}`) as HTMLInputElement | null;
              await fetch("/api/admin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tenantId: tenant.id, amount: Number(input?.value ?? 0), note: "Manual top-up" }) });
              const res = await fetch("/api/admin");
              if (res.ok) setData(await res.json());
            }}>Top up</Button>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
