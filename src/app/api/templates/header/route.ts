import { authed } from "@/app/_auth";
import { jsonResult } from "@/app/_http";
import { err } from "@/shared/result";
import { AppError } from "@/shared/errors";

export async function POST(request: Request) {
  const { services, ctx } = await authed(request);
  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return jsonResult(err(AppError.validation("Image file is required.")));
  return jsonResult(
    await services.templates.uploadHeader(ctx, {
      bytes: await file.arrayBuffer(),
      contentType: file.type,
      filename: file.name,
    }),
  );
}
