import { authed } from "@/app/_auth";
import { jsonResult } from "@/app/_http";

export async function GET(request: Request) {
  const { services, ctx } = await authed(request);
  const url = new URL(request.url);
  return jsonResult(
    await services.templates.list(ctx, {
      status: url.searchParams.get("status") ?? undefined,
      category: url.searchParams.get("category") ?? undefined,
      language: url.searchParams.get("language") ?? undefined,
    }),
  );
}

export async function POST(request: Request) {
  const { services, ctx } = await authed(request);
  return jsonResult(await services.templates.create(ctx, await request.json()), 201);
}
