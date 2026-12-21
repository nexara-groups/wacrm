"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function ManualConnectPanel({ onConnected }: { onConnected: () => void }) {
  const [accessToken, setAccessToken] = useState("");
  const [wabaId, setWabaId] = useState("");
  const [phoneNumberId, setPhoneNumberId] = useState("");
  const [businessId, setBusinessId] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    const response = await fetch("/api/whatsapp/onboarding/manual", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        access_token: accessToken,
        waba_id: wabaId,
        phone_number_id: phoneNumberId,
        business_id: businessId || undefined,
        pin: pin || undefined,
      }),
    });
    const data = (await response.json()) as { error?: string };
    setPending(false);
    if (!response.ok) {
      setError(data.error ?? "Manual connect failed.");
      return;
    }
    onConnected();
  }

  return (
    <form className="space-y-3" onSubmit={onSubmit}>
      <p className="text-sm text-muted-foreground">
        Use a Meta System User or temporary token while Tech Provider review is in progress. Owners and admins only.
      </p>
      <div className="space-y-2">
        <Label htmlFor="manual-token">Access token</Label>
        <Input
          id="manual-token"
          type="password"
          autoComplete="off"
          value={accessToken}
          onChange={(e) => setAccessToken(e.target.value)}
          required
        />
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="manual-waba">WABA ID</Label>
          <Input id="manual-waba" value={wabaId} onChange={(e) => setWabaId(e.target.value)} required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="manual-phone">Phone number ID</Label>
          <Input id="manual-phone" value={phoneNumberId} onChange={(e) => setPhoneNumberId(e.target.value)} required />
        </div>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="manual-business">Business ID (optional)</Label>
          <Input id="manual-business" value={businessId} onChange={(e) => setBusinessId(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="manual-pin">PIN (optional)</Label>
          <Input id="manual-pin" value={pin} onChange={(e) => setPin(e.target.value)} maxLength={6} inputMode="numeric" />
          <p className="text-xs text-muted-foreground">Leave blank to generate a 6-digit PIN automatically.</p>
        </div>
      </div>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      <Button type="submit" disabled={pending}>
        {pending ? "Connecting…" : "Connect manually"}
      </Button>
    </form>
  );
}
