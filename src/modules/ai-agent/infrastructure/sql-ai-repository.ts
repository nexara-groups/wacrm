import type { TenantContext } from "../../../core/context";
import type { DatabaseProvider } from "../../../core/database";
import type { AiRepository } from "../domain/repositories";
import type { AiConfigRecord, KnowledgeDoc } from "../domain/types";

export class SqlAiRepository implements AiRepository {
  constructor(private readonly db: DatabaseProvider) {}

  async getConfig(tenant: TenantContext): Promise<AiConfigRecord> {
    await this.db.query(`insert or ignore into ai_configs (tenant_id) values ($1)`, [tenant.tenantId]);
    const { rows } = await this.db.query<{
      tenant_id: string;
      provider: string | null;
      model: string | null;
      system_prompt: string | null;
      auto_reply_enabled: number;
      daily_token_cap: number;
      monthly_token_cap: number;
      daily_spend_cap: number;
    }>(`select * from ai_configs where tenant_id = $1`, [tenant.tenantId]);
    const row = rows[0]!;
    return {
      tenantId: row.tenant_id,
      provider: row.provider,
      model: row.model,
      systemPrompt: row.system_prompt,
      autoReplyEnabled: Number(row.auto_reply_enabled) === 1,
      dailyTokenCap: Number(row.daily_token_cap ?? 100000),
      monthlyTokenCap: Number(row.monthly_token_cap ?? 2000000),
      dailySpendCap: Number(row.daily_spend_cap ?? 25),
    };
  }

  async saveConfig(tenant: TenantContext, config: AiConfigRecord): Promise<AiConfigRecord> {
    await this.getConfig(tenant);
    await this.db.query(
      `update ai_configs set provider = $2, model = $3, system_prompt = $4, auto_reply_enabled = $5,
         daily_token_cap = $6, monthly_token_cap = $7, daily_spend_cap = $8, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       where tenant_id = $1`,
      [
        tenant.tenantId,
        config.provider,
        config.model,
        config.systemPrompt,
        config.autoReplyEnabled ? 1 : 0,
        config.dailyTokenCap,
        config.monthlyTokenCap,
        config.dailySpendCap,
      ],
    );
    return this.getConfig(tenant);
  }

  async listDocs(tenant: TenantContext): Promise<KnowledgeDoc[]> {
    const { rows } = await this.db.query<{ id: string; tenant_id: string; title: string; content: string | null }>(
      `select id, tenant_id, title, content from ai_knowledge_documents where tenant_id = $1 order by created_at desc`,
      [tenant.tenantId],
    );
    return rows.map((row) => ({ id: row.id, tenantId: row.tenant_id, title: row.title, content: row.content }));
  }

  async addDoc(tenant: TenantContext, doc: KnowledgeDoc): Promise<KnowledgeDoc> {
    await this.db.query(
      `insert into ai_knowledge_documents (id, tenant_id, title, content) values ($1, $2, $3, $4)`,
      [doc.id, tenant.tenantId, doc.title, doc.content],
    );
    return doc;
  }

  async deleteDoc(tenant: TenantContext, id: string): Promise<void> {
    await this.db.query(`delete from ai_knowledge_documents where tenant_id = $1 and id = $2`, [tenant.tenantId, id]);
  }

  async logUsage(tenant: TenantContext, input: { provider: string; model: string; tokensIn: number; tokensOut: number; cost: number; latencyMs: number }): Promise<void> {
    await this.db.query(
      `insert into ai_usage_log (id, tenant_id, provider, tokens_in, tokens_out, model, cost, latency_ms) values ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [crypto.randomUUID(), tenant.tenantId, input.provider, input.tokensIn, input.tokensOut, input.model, input.cost, input.latencyMs],
    );
  }

  async usageSince(tenant: TenantContext, sinceIso: string): Promise<{ tokens: number; cost: number }> {
    const { rows } = await this.db.query<{ tokens: number; cost: number }>(
      `select coalesce(sum(tokens_in + tokens_out), 0) as tokens, coalesce(sum(cost), 0) as cost
       from ai_usage_log where tenant_id = $1 and created_at >= $2`,
      [tenant.tenantId, sinceIso],
    );
    return { tokens: Number(rows[0]?.tokens ?? 0), cost: Number(rows[0]?.cost ?? 0) };
  }
}
