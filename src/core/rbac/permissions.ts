/**
 * Permission catalog covering every WACRM module. Format: `resource:action`.
 */
export const PERMISSIONS = [
  "profile:read:self",
  "profile:update:self",
  "users:read",
  "users:manage",
  "tenant:manage",
  "audit:read",

  "waba:read",
  "waba:connect",
  "waba:disconnect",
  "waba:profile:read",
  "waba:profile:update",

  "contacts:read",
  "contacts:write",
  "contacts:delete",
  "tags:manage",
  "custom_fields:manage",

  "inbox:read",
  "inbox:reply",
  "inbox:assign",
  "templates:read",
  "templates:manage",
  "quick_replies:manage",

  "pipelines:read",
  "pipelines:manage",
  "deals:read",
  "deals:write",

  "broadcasts:read",
  "broadcasts:manage",
  "automations:read",
  "automations:manage",
  "flows:read",
  "flows:manage",

  "ai:read",
  "ai:manage",
  "api_keys:manage",
  "webhooks:manage",
  "billing:read",
  "billing:manage",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export function isPermission(value: unknown): value is Permission {
  return typeof value === "string" && (PERMISSIONS as readonly string[]).includes(value);
}
