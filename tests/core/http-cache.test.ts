import { describe, expect, it } from "vitest";
import { jsonResult } from "../../src/app/_http";
import { ok } from "../../src/shared/result";

describe("API JSON responses", () => {
  it("marks dynamic JSON as private and uncached", async () => {
    const response = jsonResult(ok({ templates: [] }));
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await response.json()).toEqual({ templates: [] });
  });
});
