import { NextResponse } from "next/server";
import { httpStatusFor } from "@/shared/errors";
import { getServices } from "@/app/_services";

export async function GET(request: Request) {
  const services = await getServices();
  const url = new URL(request.url);
  const result = services.whatsappWebhook.verifySubscription(
    url.searchParams.get("hub.mode"),
    url.searchParams.get("hub.verify_token"),
    url.searchParams.get("hub.challenge"),
  );
  if (!result.ok) {
    const status = result.error.code === "PLATFORM" ? 503 : httpStatusFor(result.error.code);
    return NextResponse.json({ error: result.error.message, code: result.error.code }, { status });
  }
  return new NextResponse(result.value, { status: 200 });
}

export async function POST(request: Request) {
  const services = await getServices();
  const ip = request.headers.get("cf-connecting-ip") ?? "local";
  const limited = await services.rateLimiter.hit(`webhook:${ip}`, 300, 60);
  if (!limited.allowed) {
    return NextResponse.json({ error: "Rate limited" }, { status: 429 });
  }
  const rawBody = await request.text();
  const result = await services.whatsappWebhook.acceptSignedPayload(
    rawBody,
    request.headers.get("x-hub-signature-256"),
  );
  if (!result.ok) {
    const status =
      result.error.code === "PLATFORM"
        ? 503
        : result.error.code === "UNAUTHENTICATED"
          ? 401
          : httpStatusFor(result.error.code);
    return NextResponse.json({ error: result.error.message, code: result.error.code }, { status });
  }
  return NextResponse.json({ ok: true });
}
