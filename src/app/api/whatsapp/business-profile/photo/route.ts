import { resolveRequestContext } from "@/core/context";
import { jsonResult } from "@/app/_http";
import { bearerToken, getServices } from "@/app/_services";
import { err } from "@/shared/result";
import { AppError } from "@/shared/errors";

export async function POST(request: Request) {
  const services = await getServices();
  const ctx = await resolveRequestContext(bearerToken(request), services.auth);
  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) {
    return jsonResult(err(AppError.validation("A JPEG or PNG file is required.")));
  }
  const bytes = await file.arrayBuffer();
  return jsonResult(
    await services.whatsappOnboarding.uploadProfilePhoto(ctx, {
      bytes,
      contentType: file.type,
      filename: file.name,
    }),
  );
}
