export interface TemplateRecord {
  readonly id: string;
  readonly tenantId: string;
  readonly name: string;
  readonly category: string;
  readonly language: string;
  readonly headerType: string | null;
  readonly headerContent: string | null;
  readonly bodyText: string;
  readonly footerText: string | null;
  readonly buttonsJson: string | null;
  readonly status: string;
  readonly metaTemplateId: string | null;
  readonly rejectionReason: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface TemplateWriteInput {
  readonly name: string;
  readonly category: string;
  readonly language: string;
  readonly headerType?: string | null;
  readonly headerContent?: string | null;
  readonly bodyText: string;
  readonly footerText?: string | null;
  readonly buttons?: readonly { type: string; text: string; url?: string }[];
}

export interface MetaTemplateClient {
  listTemplates(wabaId: string, accessToken: string): Promise<
    Array<{
      id: string;
      name: string;
      status: string;
      category: string;
      language: string;
      components?: unknown[];
      rejectedReason?: string | null;
    }>
  >;
  createTemplate(wabaId: string, accessToken: string, payload: unknown): Promise<{ id: string; status: string }>;
  editTemplate(metaTemplateId: string, accessToken: string, payload: unknown): Promise<{ success?: boolean; status?: string }>;
  deleteTemplate(wabaId: string, accessToken: string, name: string): Promise<void>;
  uploadImageHeader(accessToken: string, bytes: ArrayBuffer, contentType: string, filename: string): Promise<string>;
}
