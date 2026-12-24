import { authed } from "@/app/_auth";
import { jsonResult } from "@/app/_http";

export async function GET(request: Request) {
  const { services, ctx } = await authed(request);
  return jsonResult(await services.billing.adminOverview(ctx));
}

export async function POST(request: Request) {
  const { services, ctx } = await authed(request);
  const body = (await request.json()) as { tenantId?: string; amount?: number; note?: string };
  return jsonResult(await services.billing.adminAdjust(ctx, body.tenantId ?? "", body.amount ?? 0, body.note ?? "Admin adjustment"));
}
