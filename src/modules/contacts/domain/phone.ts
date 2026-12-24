import { AppError } from "../../../shared/errors";

export const COUNTRY_CODES = [
  { code: "+91", label: "India (+91)" },
  { code: "+1", label: "United States / Canada (+1)" },
  { code: "+44", label: "United Kingdom (+44)" },
  { code: "+971", label: "United Arab Emirates (+971)" },
  { code: "+65", label: "Singapore (+65)" },
  { code: "+61", label: "Australia (+61)" },
] as const;

/** Normalize a phone number to E.164. Defaults to '+' plus digits. */
export function normalizeE164(input: string): string {
  const trimmed = input.trim();
  const digits = trimmed.replace(/[^\d]/g, "");
  if (digits.length < 8 || digits.length > 15) {
    throw AppError.validation("Phone number must be a valid E.164 value.");
  }
  return `+${digits}`;
}

export function tryNormalizeE164(input: string): string | null {
  try {
    return normalizeE164(input);
  } catch {
    return null;
  }
}

export function normalizeCountryCode(input: string): string {
  const digits = input.trim().replace(/[^\d]/g, "");
  if (!digits || digits.length > 4) {
    throw AppError.validation("Country code must look like +91.");
  }
  return `+${digits}`;
}

export function combineCountryCodeAndPhone(countryCode: string | undefined, phone: string): string {
  const local = phone.trim();
  if (!local) throw AppError.validation("Phone number is required.");
  if (local.startsWith("+")) return normalizeE164(local);
  if (!countryCode?.trim()) {
    const digits = local.replace(/\D/g, "");
    if (digits.length === 10) return normalizeE164(`+91${digits}`);
    return normalizeE164(local);
  }
  const code = normalizeCountryCode(countryCode);
  const localDigits = local.replace(/\D/g, "");
  if (!localDigits) throw AppError.validation("Phone number is required.");
  return normalizeE164(`${code}${localDigits}`);
}

export function splitE164(phone: string): { countryCode: string; local: string } {
  const normalized = tryNormalizeE164(phone) ?? phone;
  const known = [...COUNTRY_CODES.map((item) => item.code)].sort((a, b) => b.length - a.length);
  const match = known.find((code) => normalized.startsWith(code));
  if (match) return { countryCode: match, local: normalized.slice(match.length) };
  const digits = normalized.replace(/[^\d]/g, "");
  return { countryCode: "+91", local: digits };
}
