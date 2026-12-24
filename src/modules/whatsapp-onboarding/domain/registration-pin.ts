import { AppError } from "../../../shared/errors";

const PIN_RE = /^\d{6}$/;
const PIN_SPACE = 1_000_000;
const PIN_LIMIT = 4_294_000_000; // largest multiple of PIN_SPACE below 2^32

export function generateWhatsAppPin(): string {
  const buffer = new Uint32Array(1);
  let value = 0;
  do {
    crypto.getRandomValues(buffer);
    value = buffer[0] ?? 0;
  } while (value >= PIN_LIMIT);
  return String(value % PIN_SPACE).padStart(6, "0");
}

export function resolveRegistrationPin(pin?: string | null): string {
  const trimmed = pin?.trim() ?? "";
  if (!trimmed) return generateWhatsAppPin();
  if (!PIN_RE.test(trimmed)) {
    throw AppError.validation("WhatsApp registration PIN must be 6 digits.");
  }
  return trimmed;
}
