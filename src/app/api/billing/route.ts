import { authed } from "@/app/_auth";
import { jsonResult } from "@/app/_http";

export async function GET(request: Request) {
  const { services, ctx } = await authed(request);
  return jsonResult(await services.billing.getWallet(ctx));
}

export async function POST(request: Request) {
  const { services, ctx } = await authed(request);
  const body = (await request.json()) as { action?: string; amount?: number };
  if (body.action === "grant") return jsonResult(await services.billing.grantLocal(ctx, body.amount ?? 0));
  return jsonResult(await services.billing.createTopUp(ctx, body.amount ?? 0));
}
