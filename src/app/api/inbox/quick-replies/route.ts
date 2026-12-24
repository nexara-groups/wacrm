import { authed } from "@/app/_auth";
import { jsonResult } from "@/app/_http";

export async function GET(request: Request) {
  const { services, ctx } = await authed(request);
  return jsonResult(await services.inbox.listQuickReplies(ctx));
}

export async function POST(request: Request) {
  const { services, ctx } = await authed(request);
  const body = (await request.json()) as { title?: string; body?: string };
  return jsonResult(await services.inbox.createQuickReply(ctx, body.title ?? "", body.body ?? ""), 201);
}
