import { describe, expect, it } from "vitest";
import { combineCountryCodeAndPhone, splitE164 } from "../../src/modules/contacts/domain/phone";

describe("phone normalization", () => {
  it("prefixes a 10-digit Indian local number with +91", () => {
    expect(combineCountryCodeAndPhone("+91", "9640141074")).toBe("+919640141074");
    expect(combineCountryCodeAndPhone(undefined, "9640141074")).toBe("+919640141074");
  });

  it("keeps an already complete E.164 number", () => {
    expect(combineCountryCodeAndPhone("+91", "+919640141074")).toBe("+919640141074");
  });

  it("splits a stored E.164 number back into country code and local digits", () => {
    expect(splitE164("+919640141074")).toEqual({ countryCode: "+91", local: "9640141074" });
  });
});
