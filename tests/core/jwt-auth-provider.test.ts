import { describe, expect, it } from "vitest";
import { JwtAuthProvider } from "../../src/core/auth/providers/jwt-auth-provider";
import { PermissionService } from "../../src/core/rbac";
import { SqlUserAuthRepository } from "../../src/infrastructure/repositories/sql-user-auth-repository";
import { createMigratedTestDb } from "../helpers/test-db";

describe("JwtAuthProvider", () => {
  it("rejects an HMAC secret shorter than 32 bytes", async () => {
    const { provider } = await createMigratedTestDb();
    expect(
      () =>
        new JwtAuthProvider(
          { secret: "too-short", issuer: "nexara-wacrm", audience: "nexara-wacrm" },
          new SqlUserAuthRepository(provider),
          new PermissionService(),
        ),
    ).toThrow(/at least 32 bytes/);
  });

  it("issues a tenant-scoped session for a bootstrap owner", async () => {
    const { provider } = await createMigratedTestDb();
    const users = new SqlUserAuthRepository(provider);
    const auth = new JwtAuthProvider(
      {
        secret: "a-testing-secret-that-is-long-enough-for-hs256",
        issuer: "nexara-wacrm",
        audience: "nexara-wacrm",
        passwordCost: 4,
      },
      users,
      new PermissionService(),
    );

    const passwordHash = await auth.hashPassword("correct-password");
    await users.createOwnerAccount({
      tenantId: "tenant_1",
      tenantName: "Nexara",
      userId: "user_1",
      email: "owner@example.test",
      passwordHash,
      displayName: "Owner",
    });

    const session = await auth.login({ email: "Owner@Example.test", password: "correct-password" });
    expect(session.user).toMatchObject({
      userId: "user_1",
      tenantId: "tenant_1",
      email: "owner@example.test",
      role: "owner",
    });
    await expect(auth.getCurrentUser(session.accessToken)).resolves.toMatchObject({
      tenantId: "tenant_1",
      role: "owner",
    });
  });
});
