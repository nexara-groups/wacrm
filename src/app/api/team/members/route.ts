import { authed } from "@/app/_auth";
import { jsonResult } from "@/app/_http";

export async function POST(request: Request) {
  const { services, ctx } = await authed(request);
  return jsonResult(await services.team.createMember(ctx, await request.json()), 201);
}
