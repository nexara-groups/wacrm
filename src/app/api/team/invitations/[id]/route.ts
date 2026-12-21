import { authed } from "@/app/_auth";
import { jsonResult } from "@/app/_http";

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const { services, ctx } = await authed(request);
  return jsonResult(await services.team.revokeInvitation(ctx, id));
}
