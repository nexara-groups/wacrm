import type { TenantContext } from "../../../core/context";
import type {
  PhoneNumberLookup,
  WabaConnectionRecord,
  WhatsAppBusinessProfileRecord,
} from "./types";

export interface WabaConnectionRepository {
  findActive(tenant: TenantContext): Promise<WabaConnectionRecord | null>;
  findByPhoneNumberId(tenant: TenantContext, phoneNumberId: string): Promise<WabaConnectionRecord | null>;
  /** Global webhook routing lookup by Meta phone_number_id. */
  findTenantByPhoneNumberId(phoneNumberId: string): Promise<PhoneNumberLookup | null>;
  findTenantByWabaId(wabaId: string): Promise<PhoneNumberLookup | null>;
  upsert(tenant: TenantContext, record: Omit<WabaConnectionRecord, "createdAt" | "updatedAt">): Promise<WabaConnectionRecord>;
  disconnect(tenant: TenantContext): Promise<void>;
}

export interface WhatsAppBusinessProfileRepository {
  find(tenant: TenantContext, phoneNumberId: string): Promise<WhatsAppBusinessProfileRecord | null>;
  upsert(tenant: TenantContext, record: WhatsAppBusinessProfileRecord): Promise<WhatsAppBusinessProfileRecord>;
}
