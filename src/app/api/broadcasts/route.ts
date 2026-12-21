import { authed } from "@/app/_auth";
import { jsonResult } from "@/app/_http";

export async function GET(request: Request) {
  const { services, ctx } = await authed(request);
  return jsonResult(await services.broadcasts.list(ctx));
}

export async function POST(request: Request) {
  const { services, ctx } = await authed(request);
  return jsonResult(await services.broadcasts.create(ctx, await request.json()), 201);
}
