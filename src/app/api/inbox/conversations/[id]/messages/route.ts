import { authed } from "@/app/_auth";
import { jsonResult } from "@/app/_http";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const { services, ctx } = await authed(request);
  const contentType = request.headers.get("content-type") ?? "";
  if (contentType.includes("multipart/form-data")) {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return jsonResult(await services.dispatch.sendText(ctx, id, ""));
    }
    return jsonResult(
      await services.dispatch.sendMedia(ctx, id, {
        bytes: await file.arrayBuffer(),
        contentType: file.type,
        filename: file.name,
      }),
    );
  }
  const body = (await request.json()) as {
    type?: string;
    text?: string;
    replyTo?: string;
    templateName?: string;
    language?: string;
    interactive?: unknown;
    wamid?: string;
    emoji?: string;
  };
  if (body.type === "template") {
    return jsonResult(await services.dispatch.sendTemplate(ctx, id, body.templateName ?? "", body.language ?? "en_US"));
  }
  if (body.type === "interactive") return jsonResult(await services.dispatch.sendInteractive(ctx, id, body.interactive));
  if (body.type === "reaction") return jsonResult(await services.dispatch.sendReaction(ctx, id, body.wamid ?? "", body.emoji ?? "👍"));
  return jsonResult(await services.dispatch.sendText(ctx, id, body.text ?? "", body.replyTo));
}
