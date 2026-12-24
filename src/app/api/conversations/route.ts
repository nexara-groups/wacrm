import { authed } from "@/app/_auth";
import { jsonResult } from "@/app/_http";

export async function POST(request: Request) {
  const { services, ctx } = await authed(request);
  const body = (await request.json()) as { contactId?: string };
  return jsonResult(await services.inbox.openForContact(ctx, body.contactId ?? ""), 201);
}
