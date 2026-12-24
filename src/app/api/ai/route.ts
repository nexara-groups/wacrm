import { authed } from "@/app/_auth";
import { jsonResult } from "@/app/_http";

export async function GET(request: Request) {
  const { services, ctx } = await authed(request);
  return jsonResult(await services.ai.getConfig(ctx));
}

export async function PUT(request: Request) {
  const { services, ctx } = await authed(request);
  return jsonResult(await services.ai.saveConfig(ctx, await request.json()));
}
