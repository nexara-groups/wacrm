import { authed } from "@/app/_auth";
import { jsonResult } from "@/app/_http";

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const { services, ctx } = await authed(request);
  const body = (await request.json()) as { tagIds?: string[] };
  return jsonResult(await services.contacts.setTags(ctx, id, body.tagIds ?? []));
}
