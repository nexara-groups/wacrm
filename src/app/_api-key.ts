import { getServices } from "./_services";

export async function apiKeyContext(request: Request) {
  const services = await getServices();
  const header = request.headers.get("authorization") ?? "";
  const token = header.replace(/^Bearer\s+/i, "");
  const auth = await services.publicApi.authenticate(token);
  if (!auth) return null;
  const limited = await services.rateLimiter.hit(`v1:${auth.tenantId}`, 120, 60);
  if (!limited.allowed) return { limited: true as const };
  return { services, ctx: services.publicApi.apiContext(auth.tenantId), limited: false as const };
}
