export interface ContactRecord {
  readonly id: string;
  readonly tenantId: string;
  readonly phone: string;
  readonly name: string | null;
  readonly email: string | null;
  readonly company: string | null;
  readonly avatarUrl: string | null;
  readonly optedOut: boolean;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly tags: readonly TagRecord[];
}

export interface TagRecord {
  readonly id: string;
  readonly tenantId: string;
  readonly name: string;
  readonly color: string;
}

export interface CustomFieldRecord {
  readonly id: string;
  readonly tenantId: string;
  readonly fieldName: string;
  readonly fieldType: string;
  readonly fieldOptions: string | null;
}

export interface ContactNoteRecord {
  readonly id: string;
  readonly tenantId: string;
  readonly contactId: string;
  readonly userId: string | null;
  readonly noteText: string;
  readonly createdAt: string;
}

export interface ContactDetail extends ContactRecord {
  readonly notes: readonly ContactNoteRecord[];
  readonly customValues: Readonly<Record<string, string>>;
}

export interface ContactWriteInput {
  readonly phone: string;
  readonly countryCode?: string;
  readonly name?: string | null;
  readonly email?: string | null;
  readonly company?: string | null;
  readonly optedOut?: boolean;
  readonly tags?: readonly string[];
}

export interface CsvImportSummary {
  readonly created: number;
  readonly updated: number;
  readonly skipped: number;
  readonly errors: readonly string[];
}
