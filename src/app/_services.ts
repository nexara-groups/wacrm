import { getCloudflareContext } from "@opennextjs/cloudflare";
import { createServices, type Services } from "../core";
import type { CloudflareBindings } from "../core/platform/providers/cloudflare-platform-provider";
import { SESSION_COOKIE } from "../core/auth";
import { getLocalSqlJsDatabase } from "./_local-runtime";

let cached: Services | null = null;
let pending: Promise<Services> | null = null;

export async function getServices(): Promise<Services> {
  try {
    const { env } = getCloudflareContext();
    return createServices(ensureAuthEnv(env as unknown as CloudflareBindings));
  } catch {
    if (cached) return cached;
    if (!pending) pending = createLocalServices();
    cached = await pending;
    return cached;
  }
}

async function createLocalServices(): Promise<Services> {
  const database = await getLocalSqlJsDatabase();
  return createServices(
    ensureAuthEnv({
      ...process.env,
      PLATFORM_PROVIDER: "memory",
    } as CloudflareBindings),
    { database },
  );
}

function ensureAuthEnv(env: CloudflareBindings): CloudflareBindings {
  return {
    ...env,
    AUTH_SECRET:
      (typeof env.AUTH_SECRET === "string" && env.AUTH_SECRET) ||
      process.env.AUTH_SECRET ||
      "local-dev-auth-secret-must-be-32b!",
    AUTH_ISSUER: (typeof env.AUTH_ISSUER === "string" && env.AUTH_ISSUER) || process.env.AUTH_ISSUER || "nexara-wacrm",
    AUTH_AUDIENCE:
      (typeof env.AUTH_AUDIENCE === "string" && env.AUTH_AUDIENCE) || process.env.AUTH_AUDIENCE || "nexara-wacrm",
    ENCRYPTION_KEY:
      (typeof env.ENCRYPTION_KEY === "string" && env.ENCRYPTION_KEY) ||
      process.env.ENCRYPTION_KEY ||
      "0000000000000000000000000000000000000000000000000000000000000000",
  };
}

export function bearerToken(request: Request): string | null {
  const header = request.headers.get("authorization") ?? "";
  const match = /^Bearer\s+(.+)$/i.exec(header);
  if (match) return match[1]!.trim();
  const cookie = request.headers.get("cookie") ?? "";
  const parts = cookie.split(";").map((part) => part.trim());
  for (const part of parts) {
    if (part.startsWith(`${SESSION_COOKIE}=`)) {
      return decodeURIComponent(part.slice(SESSION_COOKIE.length + 1));
    }
  }
  return null;
}
