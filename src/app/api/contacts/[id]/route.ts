import { authed } from "@/app/_auth";
import { jsonResult } from "@/app/_http";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const { services, ctx } = await authed(request);
  return jsonResult(await services.contacts.get(ctx, id));
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const { services, ctx } = await authed(request);
  return jsonResult(await services.contacts.update(ctx, id, await request.json()));
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const { services, ctx } = await authed(request);
  return jsonResult(await services.contacts.remove(ctx, id));
}
