import type { TenantContext } from "../../../core/context";

export interface WalletRecord {
  readonly tenantId: string;
  readonly balance: number;
  readonly reservedBalance: number;
  readonly rate: number;
}

export interface WalletTransaction {
  readonly id: string;
  readonly tenantId: string;
  readonly type: string;
  readonly amount: number;
  readonly balanceAfter: number;
  readonly note: string | null;
  readonly createdAt: string;
}

export interface BillingRepository {
  getWallet(tenant: TenantContext): Promise<WalletRecord>;
  reserve(tenant: TenantContext, amount: number, referenceId: string): Promise<boolean>;
  capture(tenant: TenantContext, amount: number, referenceId: string): Promise<void>;
  refund(tenant: TenantContext, amount: number, referenceId: string): Promise<void>;
  credit(tenant: TenantContext, amount: number, type: "recharge" | "adjustment", note: string, createdBy?: string): Promise<WalletRecord>;
  listTransactions(tenant: TenantContext): Promise<WalletTransaction[]>;
  createRechargeOrder(tenant: TenantContext, input: { id: string; amount: number; provider: string }): Promise<void>;
  markRechargePaid(tenant: TenantContext, orderId: string, providerRef: string): Promise<boolean>;
  isPlatformAdmin(userId: string): Promise<boolean>;
  listTenants(): Promise<Array<{ id: string; name: string; balance: number }>>;
  systemStats(): Promise<{ tenants: number; users: number; messages: number }>;
}
