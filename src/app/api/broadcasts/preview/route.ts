import { authed } from "@/app/_auth";
import { jsonResult } from "@/app/_http";

export async function POST(request: Request) {
  const { services, ctx } = await authed(request);
  const body = (await request.json()) as { audience?: { type: "all" | "tag" | "contacts"; tagId?: string; contactIds?: string[] } };
  return jsonResult(await services.broadcasts.previewAudience(ctx, body.audience ?? { type: "all" }));
}
