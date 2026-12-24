import { AppError } from "../../../shared/errors";
import type { AiProvider } from "../domain/types";

export class HttpAiProvider implements AiProvider {
  constructor(
    private readonly provider: string,
    private readonly apiKey: string,
  ) {}

  async complete(input: { model: string; system: string; prompt: string }) {
    if (!this.apiKey) throw AppError.validation("AI provider API key is not configured on the server.");
    if (this.provider === "anthropic") return this.anthropic(input);
    return this.openaiCompatible(input);
  }

  private async openaiCompatible(input: { model: string; system: string; prompt: string }) {
    const base = this.provider === "openrouter" ? "https://openrouter.ai/api/v1" : "https://api.openai.com/v1";
    const response = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${this.apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: input.model,
        messages: [
          { role: "system", content: input.system },
          { role: "user", content: input.prompt },
        ],
      }),
    });
    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number };
      error?: { message?: string };
    };
    if (!response.ok) throw AppError.externalService(data.error?.message ?? "AI provider request failed");
    return {
      text: data.choices?.[0]?.message?.content ?? "",
      tokensIn: data.usage?.prompt_tokens ?? 0,
      tokensOut: data.usage?.completion_tokens ?? 0,
    };
  }

  private async anthropic(input: { model: string; system: string; prompt: string }) {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": this.apiKey,
        "anthropic-version": "2023-06-01",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: input.model,
        max_tokens: 512,
        system: input.system,
        messages: [{ role: "user", content: input.prompt }],
      }),
    });
    const data = (await response.json()) as {
      content?: Array<{ text?: string }>;
      usage?: { input_tokens?: number; output_tokens?: number };
      error?: { message?: string };
    };
    if (!response.ok) throw AppError.externalService(data.error?.message ?? "Anthropic request failed");
    return {
      text: data.content?.[0]?.text ?? "",
      tokensIn: data.usage?.input_tokens ?? 0,
      tokensOut: data.usage?.output_tokens ?? 0,
    };
  }
}
