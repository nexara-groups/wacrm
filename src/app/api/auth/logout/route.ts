import { NextResponse } from "next/server";
import { SESSION_COOKIE } from "@/core/auth";
import { bearerToken, getServices } from "../../../_services";

export async function POST(request: Request) {
  const token = bearerToken(request);
  if (token) {
    const { auth } = await getServices();
    await auth.logout(token);
  }
  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
  return response;
}
