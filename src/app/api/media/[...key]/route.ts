import { NextResponse } from "next/server";
import { resolveRequestContext, isAuthenticated } from "@/core/context";
import { bearerToken, getServices } from "@/app/_services";

export async function GET(
  request: Request,
  context: { params: Promise<{ key: string[] }> },
) {
  const services = await getServices();
  const ctx = await resolveRequestContext(bearerToken(request), services.auth);
  if (!isAuthenticated(ctx)) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const { key } = await context.params;
  const objectKey = key.join("/");
  if (!objectKey.startsWith(`${ctx.tenant.tenantId}/`)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const object = await services.storage.get(objectKey);
  if (!object) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return new NextResponse(object.body as BodyInit, {
    headers: {
      "Content-Type": object.contentType,
      "Cache-Control": object.cacheControl,
    },
  });
}
