import { NextResponse } from "next/server";
import { SESSION_COOKIE } from "@/core/auth";
import { AppError } from "@/shared/errors";
import { jsonError, jsonResult } from "../../../_http";
import { getServices } from "../../../_services";

export async function GET() {
  const services = await getServices();
  const count = await services.repositories.users.countUsers();
  const allowPublicSignup =
    services.platform.getEnv("ALLOW_PUBLIC_SIGNUP") === "true" || process.env.ALLOW_PUBLIC_SIGNUP === "true";
  return NextResponse.json(
    {
      needsBootstrap: count === 0,
      allowPublicSignup,
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function POST(request: Request) {
  try {
    const services = await getServices();
    const body = (await request.json()) as {
      tenantName?: string;
      email?: string;
      password?: string;
      displayName?: string;
    };
    const result = await services.signup.signup(
      {
        tenantName: body.tenantName ?? "",
        displayName: body.displayName,
        email: body.email ?? "",
        password: body.password ?? "",
      },
      { bootstrap: true },
    );
    if (!result.ok) return jsonResult(result);
    const response = NextResponse.json(
      { user: result.value.user },
      { headers: { "Cache-Control": "private, no-store" } },
    );
    response.cookies.set(SESSION_COOKIE, result.value.accessToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.APP_ENV === "production",
      path: "/",
      expires: result.value.expiresAt ? new Date(result.value.expiresAt) : undefined,
    });
    return response;
  } catch (error) {
    return jsonError(error instanceof AppError ? error : AppError.database("Bootstrap failed", error));
  }
}
