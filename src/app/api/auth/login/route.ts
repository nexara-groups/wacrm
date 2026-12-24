import { NextResponse } from "next/server";
import { SESSION_COOKIE } from "@/core/auth";
import { AppError } from "@/shared/errors";
import { jsonError } from "../../../_http";
import { getServices } from "../../../_services";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { email?: string; password?: string };
    if (!body.email || !body.password) {
      return jsonError(AppError.validation("Email and password are required."));
    }
    const services = await getServices();
    const limited = await services.rateLimiter.hit(`login:${body.email.toLowerCase()}`, 10, 60);
    if (!limited.allowed) return jsonError(AppError.forbidden("Too many login attempts. Try again shortly."));
    const session = await services.auth.login({ email: body.email, password: body.password });
    const response = NextResponse.json({ user: session.user });
    response.cookies.set(SESSION_COOKIE, session.accessToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.APP_ENV === "production",
      path: "/",
      expires: session.expiresAt ? new Date(session.expiresAt) : undefined,
    });
    return response;
  } catch (error) {
    return jsonError(error instanceof AppError ? error : AppError.unauthenticated("Invalid email or password"));
  }
}
