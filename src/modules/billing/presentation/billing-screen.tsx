"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function BillingScreen() {
  const [data, setData] = useState<{ wallet: { balance: number; rate: number }; transactions: Array<{ id: string; type: string; amount: number; createdAt: string }>; razorpayEnabled: boolean } | null>(null);
  const [amount, setAmount] = useState("100");

  useEffect(() => {
    void fetch("/api/billing").then(async (res) => {
      if (res.ok) setData(await res.json());
    });
  }, []);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold text-[#2C3F5E]">Billing</h1>
      <Card>
        <CardHeader><CardTitle>Prepaid wallet (INR)</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          <p className="text-2xl font-semibold">₹{data?.wallet.balance ?? 0}</p>
          <p className="text-sm text-muted-foreground">Per-message rate ₹{data?.wallet.rate ?? 1.5}</p>
          <div className="flex gap-2">
            <Input value={amount} onChange={(e) => setAmount(e.target.value)} />
            <Button onClick={async () => {
              await fetch("/api/billing", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "grant", amount: Number(amount) }) });
              const res = await fetch("/api/billing");
              if (res.ok) setData(await res.json());
            }}>Grant local credits</Button>
          </div>
          {!data?.razorpayEnabled ? <p className="text-sm text-muted-foreground">Razorpay is not configured. Use the local/admin grant flow.</p> : null}
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Ledger</CardTitle></CardHeader>
        <CardContent className="space-y-1 text-sm">
          {data?.transactions.map((txn) => <p key={txn.id}>{txn.type} · {txn.amount} · {txn.createdAt}</p>)}
        </CardContent>
      </Card>
    </div>
  );
}
