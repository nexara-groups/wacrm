import { NextResponse } from "next/server";
import { resolveRequestContext, isAuthenticated } from "@/core/context";
import { bearerToken, getServices } from "../../../_services";

export async function GET(request: Request) {
  const services = await getServices();
  const ctx = await resolveRequestContext(bearerToken(request), services.auth);
  if (!isAuthenticated(ctx)) {
    return NextResponse.json(
      { error: "Not authenticated", code: "UNAUTHENTICATED" },
      { status: 401, headers: { "Cache-Control": "private, no-store" } },
    );
  }
  return NextResponse.json(
    {
      user: ctx.user,
      permissions: services.permissions.permissionsFor(ctx.user.role),
      isPlatformAdmin: await services.billing.isPlatformAdmin(ctx.user.userId),
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
