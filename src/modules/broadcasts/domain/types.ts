export interface BroadcastRecord {
  readonly id: string;
  readonly tenantId: string;
  readonly name: string;
  readonly templateName: string;
  readonly templateLanguage: string;
  readonly templateVariables: string | null;
  readonly audienceFilter: string | null;
  readonly scheduledAt: string | null;
  readonly status: string;
  readonly totalRecipients: number;
  readonly sentCount: number;
  readonly deliveredCount: number;
  readonly readCount: number;
  readonly failedCount: number;
}

export interface AudienceFilter {
  readonly type: "all" | "tag" | "contacts";
  readonly tagId?: string;
  readonly contactIds?: readonly string[];
}

export interface BroadcastWriteInput {
  readonly name: string;
  readonly templateName: string;
  readonly templateLanguage?: string;
  readonly templateVariables?: Record<string, string>;
  readonly audience: AudienceFilter;
  readonly scheduledAt?: string | null;
}
