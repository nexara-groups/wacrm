import { NextResponse } from "next/server";
import { apiKeyContext } from "@/app/_api-key";
import { jsonResult } from "@/app/_http";

export async function GET(request: Request) {
  const auth = await apiKeyContext(request);
  if (!auth) return NextResponse.json({ error: "Invalid API key" }, { status: 401 });
  if (auth.limited) return NextResponse.json({ error: "Rate limited" }, { status: 429 });
  return jsonResult(await auth.services.contacts.list(auth.ctx));
}

export async function POST(request: Request) {
  const auth = await apiKeyContext(request);
  if (!auth) return NextResponse.json({ error: "Invalid API key" }, { status: 401 });
  if (auth.limited) return NextResponse.json({ error: "Rate limited" }, { status: 429 });
  return jsonResult(await auth.services.contacts.create(auth.ctx, await request.json()), 201);
}
