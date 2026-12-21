import { authed } from "@/app/_auth";
import { jsonResult } from "@/app/_http";

export async function POST(request: Request) {
  const { services, ctx } = await authed(request);
  const csv = await request.text();
  return jsonResult(await services.contacts.importCsv(ctx, csv));
}
