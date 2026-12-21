export const ROLES = ["owner", "admin", "manager", "member"] as const;

export type Role = (typeof ROLES)[number];

export function isRole(value: unknown): value is Role {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}

export const ROLE_RANK: Record<Role, number> = {
  owner: 40,
  admin: 30,
  manager: 20,
  member: 10,
};

export function roleAtLeast(role: Role, minimum: Role): boolean {
  return ROLE_RANK[role] >= ROLE_RANK[minimum];
}
