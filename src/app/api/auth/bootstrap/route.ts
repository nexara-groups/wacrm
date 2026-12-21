import { NextResponse } from "next/server";
import { SESSION_COOKIE } from "@/core/auth";
import { AppError } from "@/shared/errors";
import { jsonError } from "../../../_http";
import { getServices } from "../../../_services";

export async function GET() {
  const { repositories } = await getServices();
  const count = await repositories.users.countUsers();
  return NextResponse.json({
    needsBootstrap: count === 0,
    allowPublicSignup: process.env.ALLOW_PUBLIC_SIGNUP === "true",
  });
}

export async function POST(request: Request) {
  try {
    const services = await getServices();
    const count = await services.repositories.users.countUsers();
    if (count > 0) {
      return jsonError(AppError.conflict("This workspace is already bootstrapped."));
    }
    const body = (await request.json()) as {
      tenantName?: string;
      email?: string;
      password?: string;
      displayName?: string;
    };
    if (!body.tenantName || !body.email || !body.password) {
      return jsonError(AppError.validation("Workspace name, email, and password are required."));
    }
    if (body.password.length < 8) {
      return jsonError(AppError.validation("Password must be at least 8 characters."));
    }
    const passwordHash = await services.jwt.hashPassword(body.password);
    const account = await services.repositories.users.createOwnerAccount({
      tenantId: crypto.randomUUID(),
      tenantName: body.tenantName,
      userId: crypto.randomUUID(),
      email: body.email.trim().toLowerCase(),
      passwordHash,
      displayName: body.displayName?.trim() || body.email,
    });
    const session = await services.jwt.issueSession(account);
    const response = NextResponse.json({ user: session.user });
    response.cookies.set(SESSION_COOKIE, session.accessToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.APP_ENV === "production",
      path: "/",
    });
    return response;
  } catch (error) {
    return jsonError(error instanceof AppError ? error : AppError.database("Bootstrap failed", error));
  }
}
