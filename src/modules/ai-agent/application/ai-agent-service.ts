import { AppError } from "../../../shared/errors";
import { err, ok, type Result } from "../../../shared/result";
import { isAuthenticated, type RequestContext } from "../../../core/context";
import type { PermissionService } from "../../../core/rbac";
import type { PlatformProvider } from "../../../core/platform";
import type { AiRepository } from "../domain/repositories";
import type { AiConfigRecord, AiProvider, KnowledgeDoc } from "../domain/types";
import { HttpAiProvider } from "../infrastructure/http-ai-provider";

export class AiAgentService {
  constructor(
    private readonly ai: AiRepository,
    private readonly permissions: PermissionService,
    private readonly platform: PlatformProvider,
    private readonly providerFactory?: (provider: string) => AiProvider,
  ) {}

  async getConfig(ctx: RequestContext) {
    try {
      const auth = this.require(ctx, "ai:read");
      const config = await this.ai.getConfig({ tenantId: auth.tenantId });
      const day = await this.ai.usageSince({ tenantId: auth.tenantId }, startOfDay());
      const month = await this.ai.usageSince({ tenantId: auth.tenantId }, startOfMonth());
      return ok({ config, day, month, docs: await this.ai.listDocs({ tenantId: auth.tenantId }) });
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async saveConfig(ctx: RequestContext, patch: Partial<AiConfigRecord>) {
    try {
      const auth = this.require(ctx, "ai:manage");
      const current = await this.ai.getConfig({ tenantId: auth.tenantId });
      return ok(await this.ai.saveConfig({ tenantId: auth.tenantId }, { ...current, ...patch, tenantId: auth.tenantId }));
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async addDoc(ctx: RequestContext, title: string, content: string): Promise<Result<KnowledgeDoc>> {
    try {
      const auth = this.require(ctx, "ai:manage");
      return ok(await this.ai.addDoc({ tenantId: auth.tenantId }, { id: crypto.randomUUID(), tenantId: auth.tenantId, title, content }));
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async deleteDoc(ctx: RequestContext, id: string) {
    try {
      const auth = this.require(ctx, "ai:manage");
      await this.ai.deleteDoc({ tenantId: auth.tenantId }, id);
      return ok({ deleted: true });
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async draft(ctx: RequestContext, prompt: string): Promise<Result<{ text: string }>> {
    try {
      const auth = this.require(ctx, "inbox:reply");
      return ok({ text: await this.complete(auth.tenantId, prompt) });
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async maybeAutoReply(tenantId: string, inboundText: string): Promise<string | null> {
    const config = await this.ai.getConfig({ tenantId });
    if (!config.autoReplyEnabled) return null;
    return this.complete(tenantId, inboundText);
  }

  async complete(tenantId: string, prompt: string): Promise<string> {
    const config = await this.ai.getConfig({ tenantId });
    await this.assertCaps(tenantId, config);
    const docs = await this.ai.listDocs({ tenantId });
    const knowledge = docs.map((doc) => `${doc.title}: ${doc.content ?? ""}`).join("\n");
    const providerName = config.provider ?? "openai";
    const provider = this.providerFactory?.(providerName) ?? this.defaultProvider(providerName);
    const started = Date.now();
    const result = await provider.complete({
      model: config.model ?? defaultModel(providerName),
      system: `${config.systemPrompt ?? "You are a helpful WhatsApp support agent."}\n\nKnowledge:\n${knowledge}`,
      prompt,
    });
    const cost = ((result.tokensIn + result.tokensOut) / 1000) * 0.002;
    await this.ai.logUsage(
      { tenantId },
      {
        provider: providerName,
        model: config.model ?? defaultModel(providerName),
        tokensIn: result.tokensIn,
        tokensOut: result.tokensOut,
        cost,
        latencyMs: Date.now() - started,
      },
    );
    return result.text;
  }

  private async assertCaps(tenantId: string, config: AiConfigRecord) {
    const day = await this.ai.usageSince({ tenantId }, startOfDay());
    const month = await this.ai.usageSince({ tenantId }, startOfMonth());
    if (day.tokens >= config.dailyTokenCap || month.tokens >= config.monthlyTokenCap || day.cost >= config.dailySpendCap) {
      throw AppError.forbidden("AI spend or token cap reached for this workspace.");
    }
  }

  private defaultProvider(provider: string): AiProvider {
    const key =
      provider === "anthropic"
        ? this.platform.getEnv("ANTHROPIC_API_KEY")
        : provider === "openrouter"
          ? this.platform.getEnv("OPENROUTER_API_KEY")
          : this.platform.getEnv("OPENAI_API_KEY");
    return new HttpAiProvider(provider, key ?? "");
  }

  private require(ctx: RequestContext, permission: Parameters<PermissionService["canInTenant"]>[1]) {
    if (!isAuthenticated(ctx)) throw AppError.unauthenticated();
    this.permissions.assertInTenant(ctx.user, permission, ctx.tenant.tenantId);
    return ctx.user;
  }
}

function startOfDay() {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  return d.toISOString();
}

function startOfMonth() {
  const d = new Date();
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)).toISOString();
}

function defaultModel(provider: string) {
  if (provider === "anthropic") return "claude-3-5-haiku-latest";
  if (provider === "openrouter") return "openai/gpt-4o-mini";
  return "gpt-4o-mini";
}

function toAppError(error: unknown): AppError {
  return error instanceof AppError ? error : AppError.externalService("AI agent failed", error);
}
