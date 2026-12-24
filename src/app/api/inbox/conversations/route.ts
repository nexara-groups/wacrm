import { authed } from "@/app/_auth";
import { jsonResult } from "@/app/_http";
import type { ConversationFilter } from "@/modules/inbox/domain/types";

export async function GET(request: Request) {
  const { services, ctx } = await authed(request);
  const filter = (new URL(request.url).searchParams.get("filter") ?? "all") as ConversationFilter;
  return jsonResult(await services.inbox.list(ctx, filter));
}

export async function POST(request: Request) {
  const { services, ctx } = await authed(request);
  const body = (await request.json()) as { contactId?: string };
  return jsonResult(await services.inbox.openForContact(ctx, body.contactId ?? ""), 201);
}
