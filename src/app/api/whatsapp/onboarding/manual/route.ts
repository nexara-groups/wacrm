import { resolveRequestContext } from "@/core/context";
import { jsonResult } from "@/app/_http";
import { bearerToken, getServices } from "@/app/_services";

export async function POST(request: Request) {
  const services = await getServices();
  const ctx = await resolveRequestContext(bearerToken(request), services.auth);
  const body = (await request.json()) as {
    access_token?: string;
    waba_id?: string;
    phone_number_id?: string;
    business_id?: string;
    pin?: string;
  };
  const result = await services.whatsappOnboarding.connectManual(ctx, {
    accessToken: body.access_token ?? "",
    wabaId: body.waba_id ?? "",
    phoneNumberId: body.phone_number_id ?? "",
    businessId: body.business_id,
    pin: body.pin,
  });
  return jsonResult(result);
}
