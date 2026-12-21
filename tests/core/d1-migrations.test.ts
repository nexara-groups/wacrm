import { describe, expect, it } from "vitest";
import { createMigratedTestDb } from "../helpers/test-db";

describe("D1 migrations", () => {
  it("applies all four migrations and creates tenant-owned tables", async () => {
    const { db, provider } = await createMigratedTestDb();
    const tables = [
      "tenants",
      "users",
      "profiles",
      "tenant_invitations",
      "platform_admins",
      "audit_logs",
      "waba_connections",
      "whatsapp_business_profiles",
      "contacts",
      "tags",
      "contact_tags",
      "custom_fields",
      "contact_custom_values",
      "contact_notes",
      "conversations",
      "messages",
      "message_reactions",
      "quick_replies",
      "message_templates",
      "pipelines",
      "pipeline_stages",
      "deals",
      "broadcasts",
      "broadcast_recipients",
      "automations",
      "automation_steps",
      "automation_logs",
      "flows",
      "flow_nodes",
      "flow_runs",
      "ai_configs",
      "ai_knowledge_documents",
      "ai_usage_log",
      "api_keys",
      "webhook_endpoints",
      "tenant_wallets",
      "credit_transactions",
      "recharge_orders",
      "billing_settings",
    ];

    for (const table of tables) {
      const result = await provider.query<{ name: string }>(
        `select name from sqlite_master where type = 'table' and name = $1 /* no-tenant */`,
        [table],
      );
      expect(result.rows[0]?.name).toBe(table);
    }

    db.close();
  });
});
