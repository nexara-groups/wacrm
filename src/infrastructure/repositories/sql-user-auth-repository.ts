import type { AuthAccount, UserAuthRepository } from "../../core/auth/user-auth-repository.interface";
import type { AtomicBatchDatabaseProvider, Row } from "../../core/database";
import { isRole, type Role } from "../../core/rbac";
import type { TenantId, UserId } from "../../shared/types";

interface AccountRow extends Row {
  user_id: string;
  tenant_id: string;
  email: string;
  password_hash: string;
  role: string;
  session_version: number;
  verified_at: string | null;
  display_name: string | null;
}

export class SqlUserAuthRepository implements UserAuthRepository {
  constructor(private readonly db: AtomicBatchDatabaseProvider) {}

  async countUsers(): Promise<number> {
    const { rows } = await this.db.query<{ count: number }>(
      `select count(*) as count from users /* no-tenant */`,
    );
    return Number(rows[0]?.count ?? 0);
  }

  async findByEmail(email: string): Promise<AuthAccount | null> {
    const { rows } = await this.db.query<AccountRow>(
      `select u.id as user_id, p.tenant_id, u.email, u.password_hash, p.role, u.session_version, u.verified_at, p.display_name
       from users u
       join profiles p on p.user_id = u.id
       where u.email = $1
       limit 1 /* no-tenant */`,
      [email],
    );
    return rows[0] ? toAccount(rows[0]) : null;
  }

  async findByUserId(userId: UserId, tenantId: TenantId): Promise<AuthAccount | null> {
    const { rows } = await this.db.query<AccountRow>(
      `select u.id as user_id, p.tenant_id, u.email, u.password_hash, p.role, u.session_version, u.verified_at, p.display_name
       from users u
       join profiles p on p.user_id = u.id
       where u.id = $1 and p.tenant_id = $2
       limit 1`,
      [userId, tenantId],
    );
    return rows[0] ? toAccount(rows[0]) : null;
  }

  async createOwnerAccount(input: {
    tenantId: TenantId;
    tenantName: string;
    userId: UserId;
    email: string;
    passwordHash: string;
    displayName: string;
    grantPlatformAdmin?: boolean;
  }): Promise<AuthAccount> {
    const slug = slugify(input.tenantName, input.tenantId);
    const statements = [
      {
        sql: `insert into tenants (id, name, slug) values ($1, $2, $3) /* no-tenant */`,
        params: [input.tenantId, input.tenantName, slug],
      },
      {
        sql: `insert into users (id, email, password_hash, verified_at) values ($1, $2, $3, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) /* no-tenant */`,
        params: [input.userId, input.email, input.passwordHash],
      },
      {
        sql: `insert into profiles (user_id, tenant_id, display_name, role) values ($1, $2, $3, 'owner')`,
        params: [input.userId, input.tenantId, input.displayName],
      },
      {
        sql: `insert into tenant_wallets (tenant_id, balance) values ($1, 0)`,
        params: [input.tenantId],
      },
      {
        sql: `insert into billing_settings (tenant_id) values ($1)`,
        params: [input.tenantId],
      },
    ];
    if (input.grantPlatformAdmin) {
      statements.push({
        sql: `insert into platform_admins (user_id) values ($1) /* no-tenant */`,
        params: [input.userId],
      });
    }
    await this.db.batch(statements);
    const created = await this.findByUserId(input.userId, input.tenantId);
    if (!created) throw new Error("Owner account insert returned no row");
    return created;
  }

  async createMemberAccount(input: {
    tenantId: TenantId;
    userId: UserId;
    email: string;
    passwordHash: string;
    displayName: string;
    role: Role;
  }): Promise<AuthAccount> {
    const existing = await this.findByEmail(input.email);
    if (!existing) {
      await this.db.query(
        `insert into users (id, email, password_hash, verified_at) values ($1, $2, $3, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) /* no-tenant */`,
        [input.userId, input.email, input.passwordHash],
      );
    }
    const userId = existing?.userId ?? input.userId;
    await this.db.query(
      `insert into profiles (user_id, tenant_id, display_name, role) values ($1, $2, $3, $4)`,
      [userId, input.tenantId, input.displayName, input.role],
    );
    const created = await this.findByUserId(userId, input.tenantId);
    if (!created) throw new Error("Member account insert returned no row");
    return created;
  }

  async revokeSessions(userId: UserId, tenantId: TenantId): Promise<void> {
    await this.db.query(
      `update users set session_version = session_version + 1, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       where id = $1 and exists (select 1 from profiles where profiles.user_id = users.id and profiles.tenant_id = $2)`,
      [userId, tenantId],
    );
  }
}

function toAccount(row: AccountRow): AuthAccount {
  return {
    userId: row.user_id,
    tenantId: row.tenant_id,
    email: row.email,
    passwordHash: row.password_hash,
    role: isRole(row.role) ? row.role : "member",
    sessionVersion: Number(row.session_version),
    verifiedAt: row.verified_at,
    displayName: row.display_name,
  };
}

function slugify(name: string, tenantId: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
  return `${base || "tenant"}-${tenantId.slice(0, 8)}`;
}
