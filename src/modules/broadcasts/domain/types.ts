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
  readonly createdAt?: string;
}

export interface AudienceFilter {
  readonly type: "all" | "tag" | "contacts";
  readonly tagId?: string;
  readonly tagIds?: readonly string[];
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

export interface AudienceContact {
  readonly id: string;
  readonly phone: string;
  readonly name: string | null;
  readonly optedOut: boolean;
}

export interface AudiencePreview {
  readonly count: number;
  readonly estimatedCost: number;
  readonly rate: number;
  readonly recipients: ReadonlyArray<{ id: string; name: string | null; phone: string }>;
  readonly excluded: ReadonlyArray<{ id: string; name: string | null; phone: string; reason: string }>;
}

export interface BroadcastRecipientRow {
  readonly id: string;
  readonly contactId: string;
  readonly name: string | null;
  readonly phone: string;
  readonly status: string;
  readonly wamid: string | null;
  readonly sentAt: string | null;
  readonly deliveredAt: string | null;
  readonly readAt: string | null;
  readonly errorMessage: string | null;
}
