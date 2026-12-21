import { authed } from "@/app/_auth";
import { jsonResult } from "@/app/_http";

export async function GET(request: Request) {
  const { services, ctx } = await authed(request);
  const url = new URL(request.url);
  return jsonResult(
    await services.deals.listDeals(ctx, url.searchParams.get("pipelineId") ?? undefined, url.searchParams.get("contactId") ?? undefined),
  );
}

export async function POST(request: Request) {
  const { services, ctx } = await authed(request);
  return jsonResult(await services.deals.createDeal(ctx, await request.json()), 201);
}
