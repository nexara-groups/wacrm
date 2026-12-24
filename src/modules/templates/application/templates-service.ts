import { AppError } from "../../../shared/errors";
import { err, ok, type Result } from "../../../shared/result";
import { isAuthenticated, type RequestContext } from "../../../core/context";
import type { PermissionService } from "../../../core/rbac";
import type { WabaConnectionRepository } from "../../whatsapp-onboarding/domain/repositories";
import type { TemplatesRepository } from "../domain/repositories";
import { sampleValuesFor, validateTemplateWrite } from "../domain/template-form";
import type { MetaTemplateClient, TemplateRecord, TemplateWriteInput } from "../domain/types";

export interface TokenCrypto {
  decrypt(payload: string): Promise<string>;
}

export class TemplatesService {
  constructor(
    private readonly templates: TemplatesRepository,
    private readonly connections: WabaConnectionRepository,
    private readonly meta: MetaTemplateClient,
    private readonly permissions: PermissionService,
    private readonly crypto: TokenCrypto,
  ) {}

  async list(
    ctx: RequestContext,
    filters?: { status?: string; category?: string; language?: string },
  ): Promise<Result<TemplateRecord[]>> {
    try {
      const auth = this.require(ctx, "templates:read");
      return ok(await this.templates.list({ tenantId: auth.tenantId }, filters));
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async sync(ctx: RequestContext): Promise<Result<{ synced: number }>> {
    try {
      const auth = this.require(ctx, "templates:manage");
      const connection = await this.requireConnection(auth.tenantId);
      const token = await this.crypto.decrypt(connection.encryptedAccessToken);
      const remote = await this.meta.listTemplates(connection.wabaId, token);
      for (const item of remote) {
        const body = extractBody(item.components);
        await this.templates.upsert(
          { tenantId: auth.tenantId },
          {
            id: crypto.randomUUID(),
            tenantId: auth.tenantId,
            name: item.name,
            category: item.category,
            language: item.language,
            headerType: null,
            headerContent: null,
            bodyText: body,
            footerText: null,
            buttonsJson: null,
            status: item.status,
            metaTemplateId: item.id,
            rejectionReason: item.status === "REJECTED" ? (item.rejectedReason ?? null) : null,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
        );
      }
      return ok({ synced: remote.length });
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async create(ctx: RequestContext, input: TemplateWriteInput): Promise<Result<TemplateRecord>> {
    try {
      const auth = this.require(ctx, "templates:manage");
      const validated = validateTemplateWrite(input);
      const connection = await this.requireConnection(auth.tenantId);
      const token = await this.crypto.decrypt(connection.encryptedAccessToken);
      const components = buildTemplateComponents(input, validated.bodyText, validated.footerText);
      const created = await this.meta.createTemplate(connection.wabaId, token, {
        name: validated.name,
        language: validated.language,
        category: validated.category,
        components,
      });
      const saved = await this.templates.upsert(
        { tenantId: auth.tenantId },
        {
          id: crypto.randomUUID(),
          tenantId: auth.tenantId,
          name: validated.name,
          category: validated.category,
          language: validated.language,
          headerType: input.headerType ?? null,
          headerContent: input.headerContent ?? null,
          bodyText: validated.bodyText,
          footerText: validated.footerText,
          buttonsJson: input.buttons ? JSON.stringify(input.buttons) : null,
          status: created.status || "PENDING",
          metaTemplateId: created.id,
          rejectionReason: null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      );
      return ok(saved);
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async update(ctx: RequestContext, id: string, input: TemplateWriteInput): Promise<Result<TemplateRecord>> {
    try {
      const auth = this.require(ctx, "templates:manage");
      const existing = await this.templates.get({ tenantId: auth.tenantId }, id);
      if (!existing) throw AppError.notFound("Template not found");
      if (!existing.metaTemplateId) {
        throw AppError.validation("This template has no Meta template id, so it cannot be edited through the Graph API.");
      }
      const validated = validateTemplateWrite({
        ...input,
        name: existing.name,
        language: existing.language,
      });
      const connection = await this.requireConnection(auth.tenantId);
      const token = await this.crypto.decrypt(connection.encryptedAccessToken);
      const components = buildTemplateComponents(input, validated.bodyText, validated.footerText);
      await this.meta.editTemplate(existing.metaTemplateId, token, {
        category: validated.category,
        components,
      });
      const saved = await this.templates.updateContent(
        { tenantId: auth.tenantId },
        {
          ...existing,
          category: validated.category,
          headerType: input.headerType ?? existing.headerType,
          headerContent: input.headerContent ?? null,
          bodyText: validated.bodyText,
          footerText: validated.footerText,
          buttonsJson: input.buttons ? JSON.stringify(input.buttons) : existing.buttonsJson,
          status: "PENDING",
          rejectionReason: null,
          updatedAt: new Date().toISOString(),
        },
      );
      return ok(saved);
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async remove(ctx: RequestContext, id: string): Promise<Result<{ deleted: true }>> {
    try {
      const auth = this.require(ctx, "templates:manage");
      const template = await this.templates.get({ tenantId: auth.tenantId }, id);
      if (!template) throw AppError.notFound("Template not found");
      const connection = await this.requireConnection(auth.tenantId);
      const token = await this.crypto.decrypt(connection.encryptedAccessToken);
      await this.meta.deleteTemplate(connection.wabaId, token, template.name);
      await this.templates.delete({ tenantId: auth.tenantId }, id);
      return ok({ deleted: true });
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async uploadHeader(
    ctx: RequestContext,
    file: { bytes: ArrayBuffer; contentType: string; filename: string },
  ): Promise<Result<{ handle: string }>> {
    try {
      const auth = this.require(ctx, "templates:manage");
      const connection = await this.requireConnection(auth.tenantId);
      const token = await this.crypto.decrypt(connection.encryptedAccessToken);
      const handle = await this.meta.uploadImageHeader(token, file.bytes, file.contentType, file.filename);
      return ok({ handle });
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async applyStatusUpdate(
    tenantId: string,
    name: string,
    language: string,
    status: string,
    metaId?: string,
    rejectionReason?: string | null,
  ) {
    await this.templates.updateStatusByName(
      { tenantId },
      name,
      language || "en_US",
      status,
      metaId,
      status === "REJECTED" ? (rejectionReason ?? null) : null,
    );
  }

  private require(ctx: RequestContext, permission: Parameters<PermissionService["canInTenant"]>[1]) {
    if (!isAuthenticated(ctx)) throw AppError.unauthenticated();
    this.permissions.assertInTenant(ctx.user, permission, ctx.tenant.tenantId);
    return ctx.user;
  }

  private async requireConnection(tenantId: string) {
    const connection = await this.connections.findActive({ tenantId });
    if (!connection) throw AppError.notFound("WhatsApp is not connected.");
    return connection;
  }
}

function buildTemplateComponents(
  input: TemplateWriteInput,
  bodyText: string,
  footerText: string | null,
): unknown[] {
  const components: unknown[] = [];
  if (input.headerType === "image" && input.headerContent) {
    components.push({
      type: "HEADER",
      format: "IMAGE",
      example: { header_handle: [input.headerContent] },
    });
  } else if (input.headerContent) {
    const headerSamples = sampleValuesFor(input.headerContent);
    components.push({
      type: "HEADER",
      format: "TEXT",
      text: input.headerContent,
      ...(headerSamples.length > 0 ? { example: { header_text: headerSamples } } : {}),
    });
  }
  const bodySamples = sampleValuesFor(bodyText);
  components.push({
    type: "BODY",
    text: bodyText,
    ...(bodySamples.length > 0 ? { example: { body_text: [bodySamples] } } : {}),
  });
  if (footerText) components.push({ type: "FOOTER", text: footerText });
  if (input.buttons?.length) {
    components.push({
      type: "BUTTONS",
      buttons: input.buttons.map((button) =>
        button.type === "URL"
          ? { type: "URL", text: button.text, url: button.url }
          : { type: "QUICK_REPLY", text: button.text },
      ),
    });
  }
  return components;
}

function extractBody(components: unknown[] | undefined): string {
  if (!components) return "";
  for (const component of components) {
    if (component && typeof component === "object" && (component as { type?: string }).type === "BODY") {
      return String((component as { text?: string }).text ?? "");
    }
  }
  return "";
}

function toAppError(error: unknown): AppError {
  return error instanceof AppError ? error : AppError.externalService("Template operation failed", error);
}
