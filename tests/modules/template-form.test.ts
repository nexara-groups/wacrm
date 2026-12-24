import { describe, expect, it } from "vitest";
import {
  normalizeTemplateName,
  sampleValuesFor,
  validateTemplateWrite,
} from "../../src/modules/templates/domain/template-form";

describe("template form helpers", () => {
  it("normalizes names to Meta's lowercase underscore format", () => {
    expect(normalizeTemplateName("Order Ready", true)).toBe("order_ready");
    expect(normalizeTemplateName("Hello-World!", true)).toBe("hello_world");
    expect(normalizeTemplateName("order_")).toBe("order_");
  });

  it("builds sample values for positional body variables", () => {
    expect(sampleValuesFor("Hello {{1}}, order {{2}}")).toEqual(["Alex", "A12345"]);
    expect(sampleValuesFor("No variables")).toEqual([]);
  });

  it("rejects unsupported categories and oversized footers", () => {
    expect(() =>
      validateTemplateWrite({
        name: "ok_name",
        category: "Promo",
        language: "en_US",
        bodyText: "Hello",
      }),
    ).toThrow(/Category/);
    expect(() =>
      validateTemplateWrite({
        name: "ok_name",
        category: "UTILITY",
        language: "en_US",
        bodyText: "Hello",
        footerText: "x".repeat(61),
      }),
    ).toThrow(/Footer/);
  });
});
