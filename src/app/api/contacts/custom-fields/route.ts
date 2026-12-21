import { authed } from "@/app/_auth";
import { jsonResult } from "@/app/_http";

export async function GET(request: Request) {
  const { services, ctx } = await authed(request);
  return jsonResult(await services.contacts.listCustomFields(ctx));
}

export async function POST(request: Request) {
  const { services, ctx } = await authed(request);
  const body = (await request.json()) as { fieldName?: string; fieldType?: string };
  return jsonResult(await services.contacts.createCustomField(ctx, body.fieldName ?? "", body.fieldType), 201);
}
