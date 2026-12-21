import { authed } from "@/app/_auth";
import { jsonResult } from "@/app/_http";

export async function GET(request: Request) {
  const { services, ctx } = await authed(request);
  const url = new URL(request.url);
  return jsonResult(
    await services.contacts.list(ctx, {
      search: url.searchParams.get("search") ?? undefined,
      tagId: url.searchParams.get("tagId") ?? undefined,
    }),
  );
}

export async function POST(request: Request) {
  const { services, ctx } = await authed(request);
  return jsonResult(await services.contacts.create(ctx, await request.json()), 201);
}
