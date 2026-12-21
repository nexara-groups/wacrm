import { authed } from "@/app/_auth";
import { jsonResult } from "@/app/_http";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const { services, ctx } = await authed(request);
  const result = await services.broadcasts.exportRecipientsCsv(ctx, id);
  if (!result.ok) return jsonResult(result);
  return new Response(result.value, {
    headers: {
      "Content-Type": "text/csv",
      "Content-Disposition": `attachment; filename=broadcast-${id}.csv`,
      "Cache-Control": "private, no-store",
    },
  });
}
