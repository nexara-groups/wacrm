import type { TenantContext } from "../../../core/context";

export interface DashboardKpis {
  readonly openConversations: number;
  readonly totalContacts: number;
  readonly pipelineValue: number;
  readonly inboundMessages: number;
  readonly outboundMessages: number;
  readonly recentActivity: readonly { id: string; text: string; at: string }[];
}

export interface DashboardRepository {
  kpis(tenant: TenantContext): Promise<DashboardKpis>;
}
