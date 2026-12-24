import { NextResponse } from "next/server";
import { SESSION_COOKIE } from "@/core/auth";
import { createTenantContext } from "@/core/context";
import { AppError } from "@/shared/errors";
import { sha256Hex } from "@/shared/webhook-crypto";
import { jsonError } from "../../../_http";
import { getServices } from "../../../_services";

export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get("token");
  if (!token) return jsonError(AppError.validation("Invite token is required."));
  const { repositories } = await getServices();
  const invitation = await repositories.invitations.findByTokenHash(await sha256Hex(token));
  if (!invitation || invitation.acceptedAt || invitation.expiresAt < new Date().toISOString()) {
    return jsonError(AppError.notFound("This invitation is invalid or has expired."));
  }
  return NextResponse.json({
    email: invitation.email,
    role: invitation.role,
    tenantId: invitation.tenantId,
  });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      token?: string;
      password?: string;
      displayName?: string;
    };
    if (!body.token || !body.password) {
      return jsonError(AppError.validation("Invite token and password are required."));
    }
    const services = await getServices();
    const invitation = await services.repositories.invitations.findByTokenHash(await sha256Hex(body.token));
    if (!invitation || invitation.acceptedAt || invitation.expiresAt < new Date().toISOString()) {
      return jsonError(AppError.notFound("This invitation is invalid or has expired."));
    }
    const passwordHash = await services.jwt.hashPassword(body.password);
    const account = await services.repositories.users.createMemberAccount({
      tenantId: invitation.tenantId,
      userId: crypto.randomUUID(),
      email: invitation.email,
      passwordHash,
      displayName: body.displayName?.trim() || invitation.email,
      role: invitation.role,
    });
    await services.repositories.invitations.markAccepted(createTenantContext(invitation.tenantId), invitation.id);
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
    return jsonError(error instanceof AppError ? error : AppError.database("Could not accept invitation", error));
  }
}
