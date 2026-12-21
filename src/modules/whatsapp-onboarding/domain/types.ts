export const META_VERTICALS = [
  "UNDEFINED",
  "OTHER",
  "AUTO",
  "BEAUTY",
  "APPAREL",
  "EDU",
  "ENTERTAIN",
  "EVENT_PLAN",
  "FINANCE",
  "GROCERY",
  "GOVT",
  "HOTEL",
  "HEALTH",
  "NONPROFIT",
  "PROF_SERVICES",
  "RETAIL",
  "TRAVEL",
  "RESTAURANT",
  "NOT_A_BIZ",
] as const;

export type MetaVertical = (typeof META_VERTICALS)[number];

export function isMetaVertical(value: unknown): value is MetaVertical {
  return typeof value === "string" && (META_VERTICALS as readonly string[]).includes(value);
}

export type OnboardingMethod = "embedded_signup" | "manual";
export type ConnectionStatus = "connected" | "disconnected" | "error";

export interface WabaConnectionRecord {
  readonly id: string;
  readonly tenantId: string;
  readonly wabaId: string;
  readonly businessId: string | null;
  readonly phoneNumberId: string;
  readonly displayPhoneNumber: string | null;
  readonly verifiedName: string | null;
  readonly encryptedAccessToken: string;
  readonly onboardingMethod: OnboardingMethod;
  readonly status: ConnectionStatus;
  readonly tokenExpiresAt: string | null;
  readonly webhookSubscribedAt: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface WhatsAppBusinessProfileRecord {
  readonly tenantId: string;
  readonly phoneNumberId: string;
  readonly about: string | null;
  readonly description: string | null;
  readonly vertical: string | null;
  readonly address: string | null;
  readonly email: string | null;
  readonly websites: readonly string[];
  readonly profilePictureUrl: string | null;
  readonly profilePictureR2Key: string | null;
  readonly lastSyncedAt: string | null;
  readonly updatedAt: string;
}

export interface BusinessProfileInput {
  readonly about?: string;
  readonly description?: string;
  readonly vertical?: string;
  readonly address?: string;
  readonly email?: string;
  readonly websites?: readonly string[];
}

export interface PhoneNumberLookup {
  readonly tenantId: string;
  readonly phoneNumberId: string;
  readonly wabaId: string;
  readonly encryptedAccessToken: string;
}
