import { describe, expect, it } from "vitest";
import { PermissionService } from "../../src/core/rbac";

describe("PermissionService", () => {
  const permissions = new PermissionService();
  const owner = {
    userId: "u1",
    tenantId: "t1",
    email: "owner@example.test",
    role: "owner" as const,
  };

  it("grants WhatsApp connect to owner and admin only", () => {
    expect(permissions.can("owner", "waba:connect")).toBe(true);
    expect(permissions.can("admin", "waba:connect")).toBe(true);
    expect(permissions.can("manager", "waba:connect")).toBe(false);
    expect(permissions.can("member", "waba:connect")).toBe(false);
  });

  it("refuses cross-tenant actions", () => {
    expect(permissions.canInTenant(owner, "waba:connect", "t1")).toBe(true);
    expect(permissions.canInTenant(owner, "waba:connect", "t2")).toBe(false);
    expect(() => permissions.assertInTenant(owner, "waba:connect", "t2")).toThrow(/lacks/);
  });
});
