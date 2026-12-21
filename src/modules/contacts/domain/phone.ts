import { AppError } from "../../../shared/errors";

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
