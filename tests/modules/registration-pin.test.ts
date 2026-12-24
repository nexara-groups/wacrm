import { describe, expect, it } from "vitest";
import { generateWhatsAppPin, resolveRegistrationPin } from "../../src/modules/whatsapp-onboarding/domain/registration-pin";
import { composeRejectionReason, formatRejectionReason } from "../../src/modules/templates/domain/rejection-reason";

describe("WhatsApp registration PIN", () => {
  it("generates a 6-digit numeric PIN", () => {
    expect(generateWhatsAppPin()).toMatch(/^\d{6}$/);
  });

  it("keeps a provided PIN and generates one when blank", () => {
    expect(resolveRegistrationPin("654321")).toBe("654321");
    expect(resolveRegistrationPin("")).toMatch(/^\d{6}$/);
    expect(resolveRegistrationPin(undefined)).toMatch(/^\d{6}$/);
  });
});

describe("template rejection reasons", () => {
  it("formats Meta rejection codes for the templates screen", () => {
    expect(formatRejectionReason("SCAM")).toMatch(/scam/i);
    expect(composeRejectionReason("INVALID_FORMAT", "Variables are adjacent.")).toBe(
      "INVALID_FORMAT: Variables are adjacent.",
    );
    expect(formatRejectionReason("INVALID_FORMAT: Variables are adjacent.")).toMatch(/Variables are adjacent/);
  });
});
