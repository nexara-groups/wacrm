import { AppError } from "../../../shared/errors";
import { err, ok } from "../../../shared/result";
import { isAuthenticated, type RequestContext } from "../../../core/context";
import type { PermissionService } from "../../../core/rbac";
import { hmacSha256Hex, sha256Hex } from "../../../shared/webhook-crypto";
import type { ContactsService } from "../../contacts/application/contacts-service";
import type { InboxService } from "../../inbox/application/inbox-service";
import type { WhatsAppDispatchService } from "../../inbox/application/whatsapp-dispatch-service";
import type { PublicApiRepository } from "../domain/repositories";

export interface TokenCrypto {
  encrypt(plaintext: string): Promise<string>;
  decrypt(payload: string): Promise<string>;
}

export class PublicApiService {
  constructor(
    private readonly repo: PublicApiRepository,
    private readonly permissions: PermissionService,
    private readonly contacts: ContactsService,
    private readonly inbox: InboxService,
    private readonly dispatch: WhatsAppDispatchService,
    private readonly crypto: TokenCrypto,
  ) {}

  async listKeys(ctx: RequestContext) {
    try {
      const auth = this.require(ctx);
      return ok({
        keys: await this.repo.listKeys({ tenantId: auth.tenantId }),
        webhooks: await this.repo.listWebhooks({ tenantId: auth.tenantId }),
        deliveries: await this.repo.listDeliveries({ tenantId: auth.tenantId }),
      });
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async createKey(ctx: RequestContext, name: string) {
    try {
      const auth = this.require(ctx);
      const raw = `nx_live_${crypto.randomUUID().replace(/-/g, "")}${crypto.randomUUID().replace(/-/g, "")}`;
      const record = await this.repo.createKey(
        { tenantId: auth.tenantId },
        { id: crypto.randomUUID(), name, prefix: raw.slice(0, 16), hash: await sha256Hex(raw), createdBy: auth.userId },
      );
      return ok({ key: raw, record });
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async authenticate(bearer: string | null): Promise<{ tenantId: string } | null> {
    if (!bearer?.startsWith("nx_live_")) return null;
    return this.repo.findByHash(await sha256Hex(bearer));
  }

  apiContext(tenantId: string): RequestContext {
    return {
      requestId: crypto.randomUUID(),
      accessToken: "api-key",
      user: { userId: "api", tenantId, email: "api@nexara.local", role: "admin" },
      tenant: { tenantId },
    };
  }

  async createWebhook(ctx: RequestContext, url: string, events: string[]) {
    try {
      const auth = this.require(ctx);
      const secret = crypto.randomUUID();
      const hook = await this.repo.createWebhook(
        { tenantId: auth.tenantId },
        { id: crypto.randomUUID(), url, events: events.length ? events : ["*"], encryptedSecret: await this.crypto.encrypt(secret) },
      );
      return ok({ hook, secret });
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async deliverEvent(tenantId: string, eventType: string, payload: unknown) {
    const hooks = await this.repo.listActiveWebhooks({ tenantId }, eventType);
    for (const hook of hooks) {
      const body = JSON.stringify({ type: eventType, tenantId, payload, occurredAt: Date.now() });
      const secret = hook.encryptedSecret ? await this.crypto.decrypt(hook.encryptedSecret) : "";
      const signature = await hmacSha256Hex(secret, body);
      let status = "failed";
      let code: number | undefined;
      let error: string | undefined;
      for (let attempt = 1; attempt <= 3; attempt += 1) {
        try {
          const response = await fetch(hook.url, {
            method: "POST",
            headers: { "Content-Type": "application/json", "X-Nexara-Signature": signature },
            body,
          });
          code = response.status;
          if (response.ok) {
            status = "delivered";
            await this.repo.logDelivery({ tenantId }, { endpointId: hook.id, eventType, status, attempt, responseCode: code });
            break;
          }
          error = `HTTP ${response.status}`;
        } catch (err) {
          error = err instanceof Error ? err.message : "delivery failed";
        }
        await this.repo.logDelivery({ tenantId }, { endpointId: hook.id, eventType, status: "failed", attempt, responseCode: code, error });
      }
    }
  }

  contactsService() {
    return this.contacts;
  }
  inboxService() {
    return this.inbox;
  }
  dispatchService() {
    return this.dispatch;
  }

  private require(ctx: RequestContext) {
    if (!isAuthenticated(ctx)) throw AppError.unauthenticated();
    this.permissions.assertInTenant(ctx.user, "api_keys:manage", ctx.tenant.tenantId);
    return ctx.user;
  }
}

function toAppError(error: unknown): AppError {
  return error instanceof AppError ? error : AppError.database("Developer API operation failed", error);
}
