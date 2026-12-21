import type { TenantContext } from "../../../core/context";
import type { DatabaseProvider } from "../../../core/database";
import type { BillingRepository, WalletRecord, WalletTransaction } from "../domain/repositories";

export class SqlBillingRepository implements BillingRepository {
  constructor(private readonly db: DatabaseProvider) {}

  async getWallet(tenant: TenantContext): Promise<WalletRecord> {
    await this.ensureWallet(tenant);
    const wallet = await this.db.query<{ balance: number; reserved_balance: number }>(
      `select balance, reserved_balance from tenant_wallets where tenant_id = $1`,
      [tenant.tenantId],
    );
    const settings = await this.db.query<{ default_per_message_rate: number }>(
      `select default_per_message_rate from billing_settings where tenant_id = $1`,
      [tenant.tenantId],
    );
    const override = await this.db.query<{ per_message_rate_override: number | null }>(
      `select per_message_rate_override from tenant_wallets where tenant_id = $1`,
      [tenant.tenantId],
    );
    return {
      tenantId: tenant.tenantId,
      balance: Number(wallet.rows[0]?.balance ?? 0),
      reservedBalance: Number(wallet.rows[0]?.reserved_balance ?? 0),
      rate: Number(override.rows[0]?.per_message_rate_override ?? settings.rows[0]?.default_per_message_rate ?? 1.5),
    };
  }

  async reserve(tenant: TenantContext, amount: number, referenceId: string): Promise<boolean> {
    await this.ensureWallet(tenant);
    const result = await this.db.query(
      `update tenant_wallets
       set balance = balance - $2, reserved_balance = reserved_balance + $2, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       where tenant_id = $1 and balance >= $2`,
      [tenant.tenantId, amount],
    );
    if (result.rowCount < 1) return false;
    const wallet = await this.getWallet(tenant);
    await this.insertTxn(tenant, "reserve", -amount, wallet.balance, referenceId, "Reserved for WhatsApp send");
    return true;
  }

  async capture(tenant: TenantContext, amount: number, referenceId: string): Promise<void> {
    await this.db.query(
      `update tenant_wallets
       set reserved_balance = max(reserved_balance - $2, 0), updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       where tenant_id = $1`,
      [tenant.tenantId, amount],
    );
    const wallet = await this.getWallet(tenant);
    await this.insertTxn(tenant, "debit", -amount, wallet.balance, referenceId, "WhatsApp send captured");
  }

  async refund(tenant: TenantContext, amount: number, referenceId: string): Promise<void> {
    await this.db.query(
      `update tenant_wallets
       set balance = balance + $2, reserved_balance = max(reserved_balance - $2, 0), updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       where tenant_id = $1`,
      [tenant.tenantId, amount],
    );
    const wallet = await this.getWallet(tenant);
    await this.insertTxn(tenant, "refund", amount, wallet.balance, referenceId, "WhatsApp send refunded");
  }

  async credit(
    tenant: TenantContext,
    amount: number,
    type: "recharge" | "adjustment",
    note: string,
    createdBy?: string,
  ): Promise<WalletRecord> {
    await this.ensureWallet(tenant);
    await this.db.query(
      `update tenant_wallets set balance = balance + $2, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') where tenant_id = $1`,
      [tenant.tenantId, amount],
    );
    const wallet = await this.getWallet(tenant);
    await this.insertTxn(tenant, type, amount, wallet.balance, null, note, createdBy);
    return wallet;
  }

  async listTransactions(tenant: TenantContext): Promise<WalletTransaction[]> {
    const { rows } = await this.db.query<{
      id: string;
      tenant_id: string;
      type: string;
      amount: number;
      balance_after: number;
      note: string | null;
      created_at: string;
    }>(
      `select id, tenant_id, type, amount, balance_after, note, created_at
       from wallet_transactions where tenant_id = $1 order by created_at desc limit 200`,
      [tenant.tenantId],
    );
    return rows.map((row) => ({
      id: row.id,
      tenantId: row.tenant_id,
      type: row.type,
      amount: Number(row.amount),
      balanceAfter: Number(row.balance_after),
      note: row.note,
      createdAt: row.created_at,
    }));
  }

  async createRechargeOrder(tenant: TenantContext, input: { id: string; amount: number; provider: string }): Promise<void> {
    await this.db.query(
      `insert into recharge_orders (id, tenant_id, amount, currency, status, provider) values ($1, $2, $3, 'INR', 'pending', $4)`,
      [input.id, tenant.tenantId, input.amount, input.provider],
    );
  }

  async markRechargePaid(tenant: TenantContext, orderId: string, providerRef: string): Promise<boolean> {
    const result = await this.db.query(
      `update recharge_orders set status = 'paid', provider_ref = $3, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       where tenant_id = $1 and id = $2 and status = 'pending'`,
      [tenant.tenantId, orderId, providerRef],
    );
    return result.rowCount > 0;
  }

  async isPlatformAdmin(userId: string): Promise<boolean> {
    const { rows } = await this.db.query<{ user_id: string }>(
      `select user_id from platform_admins where user_id = $1 limit 1 /* no-tenant */`,
      [userId],
    );
    if (rows[0]) return true;
    const count = await this.db.query<{ count: number }>(`select count(*) as count from platform_admins /* no-tenant */`);
    if (Number(count.rows[0]?.count ?? 0) > 0) return false;
    const owner = await this.db.query<{ user_id: string }>(
      `select user_id from profiles where user_id = $1 and role = 'owner' limit 1 /* no-tenant */`,
      [userId],
    );
    return Boolean(owner.rows[0]);
  }

  async listTenants(): Promise<Array<{ id: string; name: string; balance: number }>> {
    const { rows } = await this.db.query<{ id: string; name: string; balance: number }>(
      `select t.id, t.name, ifnull(w.balance, 0) as balance
       from tenants t left join tenant_wallets w on w.tenant_id = t.id
       order by t.created_at desc /* no-tenant */`,
    );
    return rows.map((row) => ({ id: row.id, name: row.name, balance: Number(row.balance) }));
  }

  async systemStats(): Promise<{ tenants: number; users: number; messages: number }> {
    const tenants = await this.db.query<{ count: number }>(`select count(*) as count from tenants /* no-tenant */`);
    const users = await this.db.query<{ count: number }>(`select count(*) as count from users /* no-tenant */`);
    const messages = await this.db.query<{ count: number }>(`select count(*) as count from messages /* no-tenant */`);
    return {
      tenants: Number(tenants.rows[0]?.count ?? 0),
      users: Number(users.rows[0]?.count ?? 0),
      messages: Number(messages.rows[0]?.count ?? 0),
    };
  }

  private async ensureWallet(tenant: TenantContext) {
    await this.db.query(`insert or ignore into tenant_wallets (tenant_id, balance) values ($1, 0)`, [tenant.tenantId]);
    await this.db.query(`insert or ignore into billing_settings (tenant_id) values ($1)`, [tenant.tenantId]);
  }

  private async insertTxn(
    tenant: TenantContext,
    type: string,
    amount: number,
    balanceAfter: number,
    referenceId: string | null,
    note: string,
    createdBy?: string,
  ) {
    await this.db.query(
      `insert into wallet_transactions (id, tenant_id, type, amount, balance_after, reference_id, note, created_by)
       values ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [crypto.randomUUID(), tenant.tenantId, type, amount, balanceAfter, referenceId, note, createdBy ?? null],
    );
  }
}
