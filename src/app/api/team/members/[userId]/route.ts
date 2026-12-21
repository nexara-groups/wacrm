import { authed } from "@/app/_auth";
import { jsonResult } from "@/app/_http";

export async function PATCH(request: Request, context: { params: Promise<{ userId: string }> }) {
  const { userId } = await context.params;
  const { services, ctx } = await authed(request);
  const body = (await request.json()) as { role?: string };
  return jsonResult(await services.team.updateRole(ctx, userId, body.role ?? ""));
}

export async function DELETE(request: Request, context: { params: Promise<{ userId: string }> }) {
  const { userId } = await context.params;
  const { services, ctx } = await authed(request);
  return jsonResult(await services.team.removeMember(ctx, userId));
}
