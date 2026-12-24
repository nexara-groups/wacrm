export interface CronWorkerEnv {
  CRON_SECRET?: string;
  NEXT_PUBLIC_SITE_URL?: string;
}

export interface WorkerFetch {
  fetch(request: Request, env: CronWorkerEnv, ctx: unknown): Promise<Response> | Response;
}

export function cronOrigin(env: CronWorkerEnv): string {
  const site = env.NEXT_PUBLIC_SITE_URL?.trim();
  if (site) return site.replace(/\/$/, "");
  return "https://wacrm.nexaragroups.com";
}

export function cronRequest(env: CronWorkerEnv): Request {
  const secret = env.CRON_SECRET?.trim() ?? "";
  return new Request(`${cronOrigin(env)}/api/cron/broadcasts`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secret}`,
      "x-cron-secret": secret,
    },
  });
}

export async function dispatchBroadcastCron(
  worker: WorkerFetch,
  env: CronWorkerEnv,
  ctx: unknown,
): Promise<Response> {
  return worker.fetch(cronRequest(env), env, ctx);
}

export interface QueueJob {
  kind?: string;
  tenantId?: string;
  broadcastId?: string;
}

export function isBroadcastJob(body: unknown): body is QueueJob {
  return Boolean(body && typeof body === "object" && (body as QueueJob).kind === "broadcast.dispatch");
}
