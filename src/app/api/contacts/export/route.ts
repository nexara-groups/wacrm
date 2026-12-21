import { authed } from "@/app/_auth";
import { jsonResult } from "@/app/_http";

export async function GET(request: Request) {
  const { services, ctx } = await authed(request);
  const result = await services.contacts.exportCsv(ctx);
  if (!result.ok) return jsonResult(result);
  return new Response(result.value, {
    headers: {
      "Content-Type": "text/csv",
      "Content-Disposition": "attachment; filename=contacts.csv",
      "Cache-Control": "private, no-store",
    },
  });
}
