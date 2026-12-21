import { NextResponse } from "next/server";
import { resolveRequestContext, isAuthenticated } from "@/core/context";
import { bearerToken, getServices } from "../../../_services";

export async function GET(request: Request) {
  const { auth } = await getServices();
  const ctx = await resolveRequestContext(bearerToken(request), auth);
  if (!isAuthenticated(ctx)) {
    return NextResponse.json({ error: "Not authenticated", code: "UNAUTHENTICATED" }, { status: 401 });
  }
  return NextResponse.json({ user: ctx.user });
}
