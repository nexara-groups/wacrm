/**
 * Provider-agnostic error model. Provider implementations translate native
 * errors into one of these so business logic only ever sees AppError.
 */
export type AppErrorCode =
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "VALIDATION"
  | "DATABASE"
  | "EXTERNAL_SERVICE"
  | "PLATFORM"
  | "PROVIDER"
  | "UNKNOWN";

export class AppError extends Error {
  readonly code: AppErrorCode;
  override readonly cause?: unknown;

  constructor(code: AppErrorCode, message: string, cause?: unknown) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.cause = cause;
  }

  static unauthenticated(message = "Not authenticated"): AppError {
    return new AppError("UNAUTHENTICATED", message);
  }
  static forbidden(message = "Permission denied"): AppError {
    return new AppError("FORBIDDEN", message);
  }
  static notFound(message = "Resource not found"): AppError {
    return new AppError("NOT_FOUND", message);
  }
  static validation(message: string): AppError {
    return new AppError("VALIDATION", message);
  }
  static conflict(message: string): AppError {
    return new AppError("CONFLICT", message);
  }
  static database(message: string, cause?: unknown): AppError {
    return new AppError("DATABASE", message, cause);
  }
  static externalService(message: string, cause?: unknown): AppError {
    return new AppError("EXTERNAL_SERVICE", message, cause);
  }
  static platform(message: string, cause?: unknown): AppError {
    return new AppError("PLATFORM", message, cause);
  }
  static provider(message: string, cause?: unknown): AppError {
    return new AppError("PROVIDER", message, cause);
  }
}

export function httpStatusFor(code: AppErrorCode): number {
  switch (code) {
    case "UNAUTHENTICATED":
      return 401;
    case "FORBIDDEN":
      return 403;
    case "NOT_FOUND":
      return 404;
    case "VALIDATION":
      return 400;
    case "CONFLICT":
      return 409;
    case "EXTERNAL_SERVICE":
      return 502;
    default:
      return 500;
  }
}
