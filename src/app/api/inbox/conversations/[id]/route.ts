import { authed } from "@/app/_auth";
import { jsonResult } from "@/app/_http";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const { services, ctx } = await authed(request);
  return jsonResult(await services.inbox.thread(ctx, id));
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const { services, ctx } = await authed(request);
  const body = (await request.json()) as { status?: string; assignedAgentId?: string | null };
  if (body.assignedAgentId !== undefined) return jsonResult(await services.inbox.assign(ctx, id, body.assignedAgentId));
  return jsonResult(await services.inbox.setStatus(ctx, id, body.status ?? "open"));
}
