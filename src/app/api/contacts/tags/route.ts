import { authed } from "@/app/_auth";
import { jsonResult } from "@/app/_http";

export async function GET(request: Request) {
  const { services, ctx } = await authed(request);
  return jsonResult(await services.contacts.listTags(ctx));
}

export async function POST(request: Request) {
  const { services, ctx } = await authed(request);
  const body = (await request.json()) as { name?: string; color?: string };
  return jsonResult(await services.contacts.createTag(ctx, body.name ?? "", body.color), 201);
}
