import { NextResponse } from "next/server";
import { getServices } from "@/app/_services";
import { httpStatusFor } from "@/shared/errors";

export async function POST(request: Request) {
  const services = await getServices();
  const raw = await request.text();
  const result = await services.billing.handleRazorpayWebhook(raw, request.headers.get("x-razorpay-signature"));
  if (!result.ok) {
    const status = result.error.code === "PLATFORM" ? 503 : httpStatusFor(result.error.code);
    return NextResponse.json({ error: result.error.message, code: result.error.code }, { status });
  }
  return NextResponse.json(result.value);
}
