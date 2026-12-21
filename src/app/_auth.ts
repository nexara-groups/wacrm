import { resolveRequestContext } from "@/core/context";
import { bearerToken, getServices } from "./_services";

export async function authed(request: Request) {
  const services = await getServices();
  const ctx = await resolveRequestContext(bearerToken(request), services.auth);
  return { services, ctx };
}
