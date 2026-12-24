import { NextResponse } from "next/server";
import { apiKeyContext } from "@/app/_api-key";
import { jsonResult } from "@/app/_http";

export async function POST(request: Request) {
  const auth = await apiKeyContext(request);
  if (!auth) return NextResponse.json({ error: "Invalid API key" }, { status: 401 });
  if (auth.limited) return NextResponse.json({ error: "Rate limited" }, { status: 429 });
  const body = (await request.json()) as { conversationId?: string; text?: string; templateName?: string; language?: string };
  if (body.templateName) {
    return jsonResult(await auth.services.dispatch.sendTemplate(auth.ctx, body.conversationId ?? "", body.templateName, body.language ?? "en_US"));
  }
  return jsonResult(await auth.services.dispatch.sendText(auth.ctx, body.conversationId ?? "", body.text ?? ""));
}
