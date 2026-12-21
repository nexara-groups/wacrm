import { authed } from "@/app/_auth";
import { jsonResult } from "@/app/_http";

export async function POST(request: Request) {
  const { services, ctx } = await authed(request);
  const body = (await request.json()) as { title?: string; content?: string };
  return jsonResult(await services.ai.addDoc(ctx, body.title ?? "", body.content ?? ""), 201);
}
