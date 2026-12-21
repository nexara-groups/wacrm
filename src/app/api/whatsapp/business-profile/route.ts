import { resolveRequestContext } from "@/core/context";
import { jsonResult } from "@/app/_http";
import { bearerToken, getServices } from "@/app/_services";

export async function GET(request: Request) {
  const services = await getServices();
  const ctx = await resolveRequestContext(bearerToken(request), services.auth);
  return jsonResult(await services.whatsappOnboarding.getBusinessProfile(ctx));
}

export async function PUT(request: Request) {
  const services = await getServices();
  const ctx = await resolveRequestContext(bearerToken(request), services.auth);
  const body = (await request.json()) as {
    about?: string;
    description?: string;
    vertical?: string;
    address?: string;
    email?: string;
    websites?: string[];
  };
  return jsonResult(await services.whatsappOnboarding.updateBusinessProfile(ctx, body));
}
