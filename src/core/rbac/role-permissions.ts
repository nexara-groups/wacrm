import type { Permission } from "./permissions";
import type { Role } from "./roles";

const MEMBER: readonly Permission[] = [
  "profile:read:self",
  "profile:update:self",
  "waba:read",
  "waba:profile:read",
  "contacts:read",
  "contacts:write",
  "inbox:read",
  "inbox:reply",
  "templates:read",
  "pipelines:read",
  "deals:read",
  "deals:write",
  "broadcasts:read",
  "automations:read",
  "flows:read",
  "ai:read",
  "billing:read",
];

const MANAGER: readonly Permission[] = [
  ...MEMBER,
  "users:read",
  "contacts:delete",
  "tags:manage",
  "custom_fields:manage",
  "inbox:assign",
  "templates:manage",
  "quick_replies:manage",
  "pipelines:manage",
  "broadcasts:manage",
  "automations:manage",
  "flows:manage",
  "ai:manage",
];

const ADMIN: readonly Permission[] = [
  ...MANAGER,
  "users:manage",
  "waba:connect",
  "waba:disconnect",
  "waba:profile:update",
  "api_keys:manage",
  "webhooks:manage",
  "audit:read",
];

const OWNER: readonly Permission[] = [
  ...ADMIN,
  "tenant:manage",
  "billing:manage",
];

export const ROLE_PERMISSIONS: Record<Role, ReadonlySet<Permission>> = {
  member: new Set(MEMBER),
  manager: new Set(MANAGER),
  admin: new Set(ADMIN),
  owner: new Set(OWNER),
};
