"use client";

import { useEffect, useMemo, useState } from "react";
import Script from "next/script";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface SessionInfo {
  waba_id?: string;
  phone_number_id?: string;
  business_id?: string;
}

export function EmbeddedSignupPanel({ onConnected }: { onConnected: () => void }) {
  const appId = process.env.NEXT_PUBLIC_META_APP_ID ?? "";
  const configId = process.env.NEXT_PUBLIC_META_EMBEDDED_SIGNUP_CONFIG_ID ?? "";
  const [sdkReady, setSdkReady] = useState(false);
  const [session, setSession] = useState<SessionInfo>({});
  const [pin, setPin] = useState("");
  const [status, setStatus] = useState("Waiting for Facebook SDK");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    function onMessage(event: MessageEvent) {
      if (typeof event.origin !== "string" || !event.origin.endsWith("facebook.com")) return;
      try {
        const payload = typeof event.data === "string" ? JSON.parse(event.data) : event.data;
        if (payload?.type === "WA_EMBEDDED_SIGNUP" && payload?.event === "FINISH") {
          setSession({
            waba_id: payload.data?.waba_id,
            phone_number_id: payload.data?.phone_number_id,
            business_id: payload.data?.business_id,
          });
          setStatus("Embedded Signup finished. Complete the server exchange.");
        }
      } catch {
        // Ignore non-JSON messages from the SDK.
      }
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  const checklist = useMemo(
    () => [
      { label: "Facebook SDK loaded", done: sdkReady },
      { label: "Meta App ID configured", done: Boolean(appId) },
      { label: "Embedded Signup config ID configured", done: Boolean(configId) },
      { label: "FINISH payload captured (WABA + phone)", done: Boolean(session.waba_id && session.phone_number_id) },
    ],
    [sdkReady, appId, configId, session],
  );

  function launch() {
    setError(null);
    if (!window.FB) {
      setError("Facebook SDK is not ready yet.");
      return;
    }
    window.FB.login(
      (response) => {
        const code = response.authResponse?.code;
        if (!code) {
          setError("Meta did not return an authorization code.");
          return;
        }
        void exchange(code);
      },
      {
        config_id: configId,
        response_type: "code",
        override_default_response_type: true,
        extras: {
          setup: {},
          featureType: "whatsapp_embedded_signup",
          sessionInfoVersion: "3",
        },
      },
    );
  }

  async function exchange(code: string) {
    if (!session.waba_id || !session.phone_number_id) {
      setError("Waiting for the WA_EMBEDDED_SIGNUP FINISH payload. Retry after Meta closes the dialog.");
      return;
    }
    setPending(true);
    const response = await fetch("/api/whatsapp/onboarding/embedded-signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code,
        waba_id: session.waba_id,
        phone_number_id: session.phone_number_id,
        business_id: session.business_id,
        pin: pin || undefined,
      }),
    });
    const data = (await response.json()) as { error?: string };
    setPending(false);
    if (!response.ok) {
      setError(data.error ?? "Embedded Signup exchange failed.");
      return;
    }
    setStatus("WhatsApp connected.");
    onConnected();
  }

  return (
    <div className="space-y-4">
      <Script
        src="https://connect.facebook.net/en_US/sdk.js"
        strategy="afterInteractive"
        onLoad={() => {
          if (!appId || !window.FB) return;
          window.FB.init({ appId, cookie: true, xfbml: false, version: "v21.0" });
          setSdkReady(true);
          setStatus("Facebook SDK ready");
        }}
      />
      <p className="text-sm text-muted-foreground">{status}</p>
      <div className="space-y-2">
        <Label htmlFor="es-pin">Optional 6-digit PIN</Label>
        <Input id="es-pin" value={pin} onChange={(e) => setPin(e.target.value)} maxLength={6} />
      </div>
      <Button onClick={launch} disabled={!sdkReady || !configId || pending}>
        {pending ? "Connecting…" : "Launch Meta Embedded Signup"}
      </Button>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      <div className="rounded-lg border bg-muted/40 p-3">
        <p className="mb-2 text-sm font-medium">Meta App Review recording checklist</p>
        <ul className="space-y-1 text-sm">
          {checklist.map((item) => (
            <li key={item.label}>
              {item.done ? "✓" : "○"} {item.label}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
