import { describe, expect, it } from "vitest";
import { JwtAuthProvider } from "../../src/core/auth/providers/jwt-auth-provider";
import { PermissionService } from "../../src/core/rbac";
import { MemoryPlatformProvider } from "../../src/core/platform/providers/memory-platform-provider";
import { SqlUserAuthRepository } from "../../src/infrastructure/repositories/sql-user-auth-repository";
import { SqlInvitationRepository } from "../../src/infrastructure/repositories/sql-invitation-repository";
import { SqlBillingRepository } from "../../src/modules/billing/infrastructure/sql-billing-repository";
import { BillingService } from "../../src/modules/billing/application/billing-service";
import { SignupService } from "../../src/modules/auth/application/signup-service";
import { SqlTeamRepository } from "../../src/modules/team/infrastructure/sql-team-repository";
import { TeamService } from "../../src/modules/team/application/team-service";
import { SqlContactsRepository } from "../../src/modules/contacts/infrastructure/sql-contacts-repository";
import { ContactsService } from "../../src/modules/contacts/application/contacts-service";
import { InMemoryEventBus } from "../../src/infrastructure/events/in-memory-event-bus";
import { createMigratedTestDb } from "../helpers/test-db";
import type { RequestContext } from "../../src/core/context";
import type { Role } from "../../src/core/rbac";

async function setup(allowPublicSignup = true) {
  const { provider } = await createMigratedTestDb();
  const users = new SqlUserAuthRepository(provider);
  const permissions = new PermissionService();
  const jwt = new JwtAuthProvider(
    {
      secret: "a-testing-secret-that-is-long-enough-for-hs256",
      issuer: "nexara-wacrm",
      audience: "nexara-wacrm",
      passwordCost: 4,
    },
    users,
    permissions,
  );
  const platform = new MemoryPlatformProvider({
    ALLOW_PUBLIC_SIGNUP: allowPublicSignup ? "true" : "false",
    APP_ENV: "test",
  });
  const signup = new SignupService(users, jwt, platform);
  const team = new TeamService(
    new SqlTeamRepository(provider),
    users,
    new SqlInvitationRepository(provider),
    jwt,
    permissions,
  );
  const billing = new BillingService(new SqlBillingRepository(provider), permissions, platform);
  const contacts = new ContactsService(new SqlContactsRepository(provider), permissions, new InMemoryEventBus());
  return { provider, users, jwt, signup, team, billing, contacts, permissions };
}

function ctx(userId: string, tenantId: string, role: Role, email: string): RequestContext {
  return {
    requestId: "r",
    accessToken: "t",
    user: { userId, tenantId, email, role },
    tenant: { tenantId },
  };
}

describe("public multi-tenant signup and team RBAC", () => {
  it("creates isolated workspaces for later public signups without platform admin", async () => {
    const { signup, billing, contacts, users } = await setup(true);
    const first = await signup.signup(
      { tenantName: "First Co", displayName: "Ada", email: "ada@example.test", password: "password1" },
      { bootstrap: true },
    );
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect(await billing.isPlatformAdmin(first.value.user.userId)).toBe(true);

    const second = await signup.signup({
      tenantName: "Second Co",
      displayName: "Grace",
      email: "grace@example.test",
      password: "password1",
    });
    expect(second.ok).toBe(true);
    if (!second.ok) return;
    expect(second.value.user.tenantId).not.toBe(first.value.user.tenantId);
    expect(await billing.isPlatformAdmin(second.value.user.userId)).toBe(false);

    const created = await contacts.create(ctx(second.value.user.userId, second.value.user.tenantId, "owner", "grace@example.test"), {
      phone: "+15550001111",
      name: "Second contact",
    });
    expect(created.ok).toBe(true);
    const firstList = await contacts.list(ctx(first.value.user.userId, first.value.user.tenantId, "owner", "ada@example.test"));
    const secondList = await contacts.list(ctx(second.value.user.userId, second.value.user.tenantId, "owner", "grace@example.test"));
    expect(firstList.ok && firstList.value).toHaveLength(0);
    expect(secondList.ok && secondList.value).toHaveLength(1);

    const duplicate = await signup.signup({
      tenantName: "Dup Co",
      email: "grace@example.test",
      password: "password1",
    });
    expect(duplicate.ok).toBe(false);
    if (!duplicate.ok) expect(duplicate.error.message).toMatch(/already exists/);
    expect(await users.countUsers()).toBe(2);
  });

  it("lets an owner add a manager and member with scoped permissions", async () => {
    const { signup, team, billing, permissions } = await setup(true);
    const owner = await signup.signup(
      { tenantName: "Nexara", email: "owner@example.test", password: "password1" },
      { bootstrap: true },
    );
    expect(owner.ok).toBe(true);
    if (!owner.ok) return;
    const ownerCtx = ctx(owner.value.user.userId, owner.value.user.tenantId, "owner", "owner@example.test");

    const manager = await team.createMember(ownerCtx, {
      name: "Campaign Lead",
      email: "manager@example.test",
      role: "manager",
      password: "password1",
    });
    const member = await team.createMember(ownerCtx, {
      name: "Inbox Agent",
      email: "agent@example.test",
      role: "member",
      password: "password1",
    });
    expect(manager.ok && member.ok).toBe(true);
    if (!manager.ok || !member.ok) return;

    const listed = await team.list(ownerCtx);
    expect(listed.ok).toBe(true);
    if (listed.ok) expect(listed.value.members).toHaveLength(3);

    expect(permissions.can("manager", "broadcasts:manage")).toBe(true);
    expect(permissions.can("manager", "templates:manage")).toBe(true);
    expect(permissions.can("member", "inbox:reply")).toBe(true);
    expect(permissions.can("member", "broadcasts:manage")).toBe(false);

    const managerBilling = await billing.getWallet(ctx(manager.value.userId, owner.value.user.tenantId, "manager", manager.value.email));
    const memberTeam = await team.createMember(ctx(member.value.userId, owner.value.user.tenantId, "member", member.value.email), {
      name: "Nope",
      email: "nope@example.test",
      role: "member",
      password: "password1",
    });
    expect(managerBilling.ok).toBe(false);
    if (!managerBilling.ok) expect(managerBilling.error.code).toBe("FORBIDDEN");
    expect(memberTeam.ok).toBe(false);
    if (!memberTeam.ok) expect(memberTeam.error.code).toBe("FORBIDDEN");
  });

  it("creates a copyable invitation and blocks last-owner removal", async () => {
    const { signup, team } = await setup(true);
    const owner = await signup.signup(
      { tenantName: "Nexara", email: "owner@example.test", password: "password1" },
      { bootstrap: true },
    );
    expect(owner.ok).toBe(true);
    if (!owner.ok) return;
    const ownerCtx = ctx(owner.value.user.userId, owner.value.user.tenantId, "owner", "owner@example.test");
    const invite = await team.createInvitation(ownerCtx, { email: "join@example.test", role: "member" }, "https://wacrm.example");
    expect(invite.ok).toBe(true);
    if (invite.ok) expect(invite.value.joinUrl).toMatch(/^https:\/\/wacrm.example\/join\//);

    const removed = await team.removeMember(ownerCtx, owner.value.user.userId);
    expect(removed.ok).toBe(false);
  });
});
