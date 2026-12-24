import { NextResponse } from "next/server";
import { getServices } from "@/app/_services";

async function run(request: Request) {
  const services = await getServices();
  const auth = services.broadcasts.verifyCronSecret(
    request.headers.get("authorization") ?? request.headers.get("x-cron-secret"),
  );
  if (!auth.ok) {
    const status = auth.error.code === "PLATFORM" ? 503 : 401;
    return NextResponse.json({ error: auth.error.message, code: auth.error.code }, { status });
  }
  const processed = await services.broadcasts.processDue();
  return NextResponse.json({ processed });
}

export async function GET(request: Request) {
  return run(request);
}

export async function POST(request: Request) {
  return run(request);
}
