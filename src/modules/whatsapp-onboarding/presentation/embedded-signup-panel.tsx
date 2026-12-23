"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Script from "next/script";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  EmbeddedSignupGate,
  parseEmbeddedSignupMessage,
  type EmbeddedSignupSession,
} from "../domain/embedded-signup-session";
import {
  embeddedSignupLoginOptions,
  type EmbeddedSignupLaunchMode,
} from "../domain/embedded-signup-launch";

const SESSION_WAIT_MS = 8000;

export function EmbeddedSignupPanel({ onConnected }: { onConnected: () => void }) {
  const appId = process.env.NEXT_PUBLIC_META_APP_ID ?? "";
  const configId = process.env.NEXT_PUBLIC_META_EMBEDDED_SIGNUP_CONFIG_ID ?? "";
  const [sdkReady, setSdkReady] = useState(false);
  const [session, setSession] = useState<EmbeddedSignupSession | null>(null);
  const [pin, setPin] = useState("");
  const [mode, setMode] = useState<EmbeddedSignupLaunchMode>("cloud_api");
  const [status, setStatus] = useState("Waiting for Facebook SDK");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const pinRef = useRef(pin);
  const modeRef = useRef(mode);
  const onConnectedRef = useRef(onConnected);
  const gateRef = useRef<EmbeddedSignupGate | null>(null);
  const waitTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    pinRef.current = pin;
  }, [pin]);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    onConnectedRef.current = onConnected;
  }, [onConnected]);

  useEffect(() => {
    const gate = new EmbeddedSignupGate(({ code, session: info }) => {
      if (waitTimer.current) clearTimeout(waitTimer.current);
      setSession(info);
      setStatus("Embedded Signup finished. Completing the server exchange.");
      void postEmbeddedSignup(code, info, pinRef.current, modeRef.current, {
        setPending,
        setError,
        setStatus,
        onConnected: () => onConnectedRef.current(),
      });
    });
    gateRef.current = gate;

    function onMessage(event: MessageEvent) {
      if (typeof event.origin !== "string" || !event.origin.endsWith("facebook.com")) return;
      const parsed = parseEmbeddedSignupMessage(typeof event.data === "string" ? safeJson(event.data) : event.data);
      if (!parsed) return;
      setSession(parsed);
      setStatus(
        parsed.phoneNumberId
          ? "Embedded Signup finished. Completing the server exchange."
          : "WhatsApp Business account received. Looking up the phone number.",
      );
      gate.receiveSession(parsed);
    }

    window.addEventListener("message", onMessage);
    return () => {
      window.removeEventListener("message", onMessage);
      if (waitTimer.current) clearTimeout(waitTimer.current);
    };
  }, []);

  const checklist = useMemo(
    () => [
      { label: "Facebook SDK loaded", done: sdkReady },
      { label: "Meta App ID configured", done: Boolean(appId) },
      { label: "Embedded Signup config ID configured", done: Boolean(configId) },
      { label: "FINISH payload captured (WABA)", done: Boolean(session?.wabaId) },
    ],
    [sdkReady, appId, configId, session],
  );

  function launch(nextMode: EmbeddedSignupLaunchMode) {
    setError(null);
    setMode(nextMode);
    modeRef.current = nextMode;
    if (!window.FB || !gateRef.current) {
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
        gateRef.current?.receiveCode(code);
        if (waitTimer.current) clearTimeout(waitTimer.current);
        waitTimer.current = setTimeout(() => {
          const current = gateRef.current?.snapshot();
          if (current?.code && !current.session) {
            setError("Waiting for the WA_EMBEDDED_SIGNUP FINISH payload. Retry after Meta closes the dialog.");
          }
        }, SESSION_WAIT_MS);
      },
      embeddedSignupLoginOptions(configId, nextMode),
    );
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
      <div className="grid gap-3 md:grid-cols-2">
        <div className="space-y-2 rounded-lg border p-3">
          <p className="font-medium">New / Cloud API number</p>
          <p className="text-sm text-muted-foreground">
            Create or connect a Cloud API number. This flow registers the number with a 6-digit PIN.
          </p>
          <div className="space-y-2">
            <Label htmlFor="es-pin">Optional 6-digit PIN</Label>
            <Input id="es-pin" value={pin} onChange={(e) => setPin(e.target.value)} maxLength={6} inputMode="numeric" />
            <p className="text-xs text-muted-foreground">Leave blank to generate a 6-digit PIN automatically.</p>
          </div>
          <Button onClick={() => launch("cloud_api")} disabled={!sdkReady || !configId || pending}>
            {pending && mode === "cloud_api" ? "Connecting…" : "Connect Cloud API number"}
          </Button>
        </div>
        <div className="space-y-2 rounded-lg border p-3">
          <p className="font-medium">Existing WhatsApp Business App (Coexistence)</p>
          <p className="text-sm text-muted-foreground">
            Connect a number already used in the WhatsApp Business App, such as +91 92575 35757. Meta keeps the app usable
            and this flow skips Cloud API PIN registration.
          </p>
          <Button onClick={() => launch("business_app")} disabled={!sdkReady || !configId || pending}>
            {pending && mode === "business_app" ? "Connecting…" : "Connect WhatsApp Business App"}
          </Button>
        </div>
      </div>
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

async function postEmbeddedSignup(
  code: string,
  info: EmbeddedSignupSession,
  pin: string,
  mode: EmbeddedSignupLaunchMode,
  ui: {
    setPending: (value: boolean) => void;
    setError: (value: string | null) => void;
    setStatus: (value: string) => void;
    onConnected: () => void;
  },
) {
  ui.setPending(true);
  ui.setError(null);
  const coexistence = mode === "business_app" || info.event === "FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING";
  const response = await fetch("/api/whatsapp/onboarding/embedded-signup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      code,
      waba_id: info.wabaId,
      phone_number_id: info.phoneNumberId,
      business_id: info.businessId,
      pin: coexistence ? undefined : pin || undefined,
      finish_event: info.event,
    }),
  });
  const data = (await response.json()) as { error?: string };
  ui.setPending(false);
  if (!response.ok) {
    ui.setError(data.error ?? "Embedded Signup exchange failed.");
    return;
  }
  ui.setStatus("WhatsApp connected.");
  ui.onConnected();
}

function safeJson(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}
