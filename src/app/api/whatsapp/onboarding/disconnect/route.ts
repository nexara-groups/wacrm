import { resolveRequestContext } from "@/core/context";
import { jsonResult } from "@/app/_http";
import { bearerToken, getServices } from "@/app/_services";

export async function DELETE(request: Request) {
  const services = await getServices();
  const ctx = await resolveRequestContext(bearerToken(request), services.auth);
  return jsonResult(await services.whatsappOnboarding.disconnect(ctx));
}
