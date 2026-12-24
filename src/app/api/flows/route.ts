import { authed } from "@/app/_auth";
import { jsonResult } from "@/app/_http";

export async function POST(request: Request) {
  const { services, ctx } = await authed(request);
  const body = (await request.json()) as { name?: string; nodes?: Array<{ nodeType: string; config?: Record<string, string> }> };
  return jsonResult(await services.automations.createFlow(ctx, body.name ?? "Flow", body.nodes ?? []), 201);
}
