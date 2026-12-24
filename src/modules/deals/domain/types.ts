export interface PipelineRecord {
  readonly id: string;
  readonly tenantId: string;
  readonly name: string;
  readonly stages: readonly StageRecord[];
}

export interface StageRecord {
  readonly id: string;
  readonly tenantId: string;
  readonly pipelineId: string;
  readonly name: string;
  readonly position: number;
  readonly color: string;
}

export interface DealRecord {
  readonly id: string;
  readonly tenantId: string;
  readonly pipelineId: string;
  readonly stageId: string;
  readonly contactId: string | null;
  readonly conversationId: string | null;
  readonly title: string;
  readonly value: number;
  readonly currency: string;
  readonly notes: string | null;
  readonly ownerUserId: string | null;
  readonly status: string;
  readonly updatedAt: string;
}

export interface DealWriteInput {
  readonly title: string;
  readonly pipelineId: string;
  readonly stageId: string;
  readonly contactId?: string | null;
  readonly conversationId?: string | null;
  readonly value?: number;
  readonly currency?: string;
  readonly notes?: string | null;
  readonly ownerUserId?: string | null;
  readonly status?: string;
}
