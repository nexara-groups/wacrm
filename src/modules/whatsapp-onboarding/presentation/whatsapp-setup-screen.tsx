"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmbeddedSignupPanel } from "./embedded-signup-panel";
import { ManualConnectPanel } from "./manual-connect-panel";
import { BusinessProfileEditor } from "./business-profile-editor";

interface Status {
  connected: boolean;
  wabaId: string | null;
  phoneNumberId: string | null;
  displayPhoneNumber: string | null;
  verifiedName: string | null;
  onboardingMethod: string | null;
  webhookSubscribedAt: string | null;
}

export function WhatsAppSetupScreen() {
  const [status, setStatus] = useState<Status | null>(null);
  const webhookUrl =
    typeof window === "undefined" ? "/api/whatsapp/webhook" : `${window.location.origin}/api/whatsapp/webhook`;

  const refresh = useCallback(async () => {
    const response = await fetch("/api/whatsapp/onboarding/status");
    if (!response.ok) return;
    setStatus((await response.json()) as Status);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/whatsapp/onboarding/status")
      .then(async (response) => {
        if (!response.ok || cancelled) return;
        setStatus((await response.json()) as Status);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  async function disconnect() {
    await fetch("/api/whatsapp/onboarding/disconnect", { method: "DELETE" });
    await refresh();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-[#2C3F5E]">WhatsApp Setup & Business Profile</h1>
        <p className="text-muted-foreground">
          Connect a WhatsApp Business number with Meta Embedded Signup, then edit the public profile.
        </p>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-4">
          <div>
            <CardTitle>Connection status</CardTitle>
            <CardDescription>Tenant-scoped WABA connection stored in D1.</CardDescription>
          </div>
          <Badge variant={status?.connected ? "default" : "secondary"}>
            {status?.connected ? "Connected" : "Not connected"}
          </Badge>
        </CardHeader>
        <CardContent className="grid gap-2 text-sm md:grid-cols-2">
          <p>WABA ID: {status?.wabaId ?? "—"}</p>
          <p>Phone number ID: {status?.phoneNumberId ?? "—"}</p>
          <p>Display number: {status?.displayPhoneNumber ?? "—"}</p>
          <p>Verified name: {status?.verifiedName ?? "—"}</p>
          <p>Method: {status?.onboardingMethod ?? "—"}</p>
          <p>Webhook subscribed: {status?.webhookSubscribedAt ?? "—"}</p>
          <p className="md:col-span-2">
            Webhook URL: <span className="font-mono">{webhookUrl}</span>
          </p>
          <p className="md:col-span-2 text-muted-foreground">
            In Meta App Dashboard → WhatsApp → Configuration, set the callback URL above and the verify token from
            META_WEBHOOK_VERIFY_TOKEN. Subscribe to messages.
          </p>
          {status?.connected ? (
            <Button variant="destructive" onClick={() => void disconnect()}>
              Disconnect
            </Button>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Onboarding</CardTitle>
          <CardDescription>Embedded Signup is the primary Tech Provider flow. Manual connect is the review fallback.</CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="embedded">
            <TabsList>
              <TabsTrigger value="embedded">Meta Embedded Signup</TabsTrigger>
              <TabsTrigger value="manual">Manual / Dev Connect</TabsTrigger>
            </TabsList>
            <TabsContent value="embedded" className="pt-4">
              <EmbeddedSignupPanel onConnected={() => void refresh()} />
            </TabsContent>
            <TabsContent value="manual" className="pt-4">
              <ManualConnectPanel onConnected={() => void refresh()} />
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>WhatsApp Business Profile</CardTitle>
          <CardDescription>Sync from Meta, edit within official limits, and save back to WhatsApp.</CardDescription>
        </CardHeader>
        <CardContent>
          <BusinessProfileEditor connected={Boolean(status?.connected)} />
        </CardContent>
      </Card>
    </div>
  );
}
