export type AutomationTrigger =
  | "inbound_message"
  | "keyword_match"
  | "contact_created"
  | "tag_added"
  | "deal_stage_changed";

export interface AutomationRecord {
  readonly id: string;
  readonly tenantId: string;
  readonly name: string;
  readonly triggerType: string;
  readonly isActive: boolean;
  readonly configJson: string | null;
}

export interface AutomationStepRecord {
  readonly id: string;
  readonly automationId: string;
  readonly position: number;
  readonly stepType: string;
  readonly configJson: string | null;
}

export interface FlowRecord {
  readonly id: string;
  readonly tenantId: string;
  readonly name: string;
  readonly status: string;
}

export interface FlowNodeRecord {
  readonly id: string;
  readonly flowId: string;
  readonly nodeType: string;
  readonly configJson: string | null;
}

export interface AutomationLogRecord {
  readonly id: string;
  readonly automationId: string;
  readonly status: string;
  readonly detailJson: string | null;
  readonly createdAt: string;
}
