import { authed } from "@/app/_auth";
import { jsonResult } from "@/app/_http";

export async function POST(request: Request) {
  const { services, ctx } = await authed(request);
  const body = (await request.json()) as { action?: string; ids?: string[]; tagId?: string };
  if (body.action === "delete") return jsonResult(await services.contacts.bulkDelete(ctx, body.ids ?? []));
  if (body.action === "tag" && body.tagId) return jsonResult(await services.contacts.bulkTag(ctx, body.ids ?? [], body.tagId));
  return jsonResult(await services.contacts.bulkDelete(ctx, []));
}
