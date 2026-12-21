import type { AuthProvider, AuthUser } from "../auth";
import { createTenantContext, type TenantContext } from "./tenant-context";

export interface RequestContext {
  readonly requestId: string;
  readonly accessToken: string | null;
  readonly user: AuthUser | null;
  readonly tenant: TenantContext | null;
}

export interface AuthenticatedContext extends RequestContext {
  readonly user: AuthUser;
  readonly tenant: TenantContext;
}

export function isAuthenticated(ctx: RequestContext): ctx is AuthenticatedContext {
  return ctx.user !== null && ctx.tenant !== null;
}

export async function resolveRequestContext(
  accessToken: string | null,
  auth: AuthProvider,
): Promise<RequestContext> {
  const requestId = crypto.randomUUID();

  if (!accessToken) {
    return { requestId, accessToken: null, user: null, tenant: null };
  }

  const user = await auth.getCurrentUser(accessToken);
  if (!user) {
    return { requestId, accessToken, user: null, tenant: null };
  }

  return {
    requestId,
    accessToken,
    user,
    tenant: createTenantContext(user.tenantId),
  };
}
