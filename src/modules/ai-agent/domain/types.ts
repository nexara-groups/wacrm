export interface AiConfigRecord {
  readonly tenantId: string;
  readonly provider: string | null;
  readonly model: string | null;
  readonly systemPrompt: string | null;
  readonly autoReplyEnabled: boolean;
  readonly dailyTokenCap: number;
  readonly monthlyTokenCap: number;
  readonly dailySpendCap: number;
}

export interface KnowledgeDoc {
  readonly id: string;
  readonly tenantId: string;
  readonly title: string;
  readonly content: string | null;
}

export interface AiProvider {
  complete(input: { model: string; system: string; prompt: string }): Promise<{ text: string; tokensIn: number; tokensOut: number }>;
}
