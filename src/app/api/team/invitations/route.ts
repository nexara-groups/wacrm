import { authed } from "@/app/_auth";
import { jsonResult } from "@/app/_http";

export async function POST(request: Request) {
  const { services, ctx } = await authed(request);
  const origin = new URL(request.url).origin;
  return jsonResult(await services.team.createInvitation(ctx, await request.json(), origin), 201);
}
