import { NextResponse } from "next/server";
import { httpStatusFor, type AppError } from "../shared/errors";
import type { Result } from "../shared/result";

export function jsonResult<T>(result: Result<T>, okStatus = 200): NextResponse {
  if (!result.ok) {
    return NextResponse.json(
      { error: result.error.message, code: result.error.code },
      { status: httpStatusFor(result.error.code) },
    );
  }
  return NextResponse.json(result.value, { status: okStatus });
}

export function jsonError(error: AppError): NextResponse {
  return NextResponse.json(
    { error: error.message, code: error.code },
    { status: httpStatusFor(error.code) },
  );
}
