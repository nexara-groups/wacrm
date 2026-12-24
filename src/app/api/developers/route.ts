import { authed } from "@/app/_auth";
import { jsonResult } from "@/app/_http";

export async function GET(request: Request) {
  const { services, ctx } = await authed(request);
  return jsonResult(await services.publicApi.listKeys(ctx));
}

export async function POST(request: Request) {
  const { services, ctx } = await authed(request);
  const body = (await request.json()) as { action?: string; name?: string; url?: string; events?: string[] };
  if (body.action === "webhook") return jsonResult(await services.publicApi.createWebhook(ctx, body.url ?? "", body.events ?? ["*"]), 201);
  return jsonResult(await services.publicApi.createKey(ctx, body.name ?? "Default"), 201);
}
