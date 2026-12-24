export const EMBEDDED_SIGNUP_FINISH_EVENTS = [
  "FINISH",
  "FINISH_ONLY_WABA",
  "FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING",
] as const;

export type EmbeddedSignupFinishEvent = (typeof EMBEDDED_SIGNUP_FINISH_EVENTS)[number];

export interface EmbeddedSignupSession {
  readonly wabaId: string;
  readonly phoneNumberId?: string;
  readonly businessId?: string;
  readonly isOnBizApp?: boolean;
  readonly event: EmbeddedSignupFinishEvent;
}

export interface EmbeddedSignupExchange {
  readonly code: string;
  readonly session: EmbeddedSignupSession;
}

const FINISH = new Set<string>(EMBEDDED_SIGNUP_FINISH_EVENTS);

export function parseEmbeddedSignupMessage(data: unknown): EmbeddedSignupSession | null {
  const payload = data && typeof data === "object" ? (data as Record<string, unknown>) : null;
  if (!payload || payload.type !== "WA_EMBEDDED_SIGNUP" || typeof payload.event !== "string") return null;
  if (!FINISH.has(payload.event)) return null;
  const details = payload.data && typeof payload.data === "object" ? (payload.data as Record<string, unknown>) : {};
  const wabaId = firstId(details.messaging_account_ids) ?? stringField(details.waba_id);
  if (!wabaId) return null;
  return {
    wabaId,
    phoneNumberId: stringField(details.phone_number_id),
    businessId: stringField(details.business_id),
    isOnBizApp: details.is_on_biz_app === true,
    event: payload.event as EmbeddedSignupFinishEvent,
  };
}

export function isReadyToExchange(code: string | null, session: EmbeddedSignupSession | null): boolean {
  return Boolean(code && session?.wabaId);
}

/** Collects the OAuth code and the Embedded Signup session, in either order. */
export class EmbeddedSignupGate {
  private code: string | null = null;
  private session: EmbeddedSignupSession | null = null;
  private settled = false;

  constructor(private readonly onReady: (exchange: EmbeddedSignupExchange) => void) {}

  receiveCode(code: string): void {
    if (!code) return;
    this.code = code;
    this.flush();
  }

  receiveSession(session: EmbeddedSignupSession): void {
    this.session = session;
    this.flush();
  }

  snapshot(): { code: string | null; session: EmbeddedSignupSession | null } {
    return { code: this.code, session: this.session };
  }

  private flush(): void {
    if (this.settled || !isReadyToExchange(this.code, this.session) || !this.session || !this.code) return;
    this.settled = true;
    this.onReady({ code: this.code, session: this.session });
  }
}

function stringField(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function firstId(value: unknown): string | undefined {
  if (!Array.isArray(value)) return undefined;
  return stringField(value[0]);
}
