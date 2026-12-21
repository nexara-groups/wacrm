import { NextResponse, type NextRequest } from "next/server";

const PUBLIC_PATHS = [
  "/login",
  "/join",
  "/signup",
  "/api/auth",
  "/api/whatsapp/webhook",
  "/api/cron",
  "/api/v1",
  "/api/billing/razorpay/webhook",
  "/brand",
];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isPublic = PUBLIC_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));
  const session = request.cookies.get("nexara_session")?.value;

  if (!session && !isPublic && !pathname.startsWith("/_next") && pathname !== "/favicon.ico") {
    const login = new URL("/login", request.url);
    login.searchParams.set("next", pathname);
    return NextResponse.redirect(login);
  }

  if (session && (pathname === "/login" || pathname === "/signup")) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  const response = NextResponse.next();
  if (pathname.startsWith("/api/") && !pathname.startsWith("/api/media/")) {
    response.headers.set("Cache-Control", "private, no-store");
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|brand/).*)"],
};
