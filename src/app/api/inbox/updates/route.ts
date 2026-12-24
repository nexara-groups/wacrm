import { authed } from "@/app/_auth";
import { jsonResult } from "@/app/_http";

export async function GET(request: Request) {
  const { services, ctx } = await authed(request);
  const since = new URL(request.url).searchParams.get("since") ?? "1970-01-01T00:00:00.000Z";
  return jsonResult(await services.inbox.updates(ctx, since));
}
