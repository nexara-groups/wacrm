import {
  dispatchBroadcastCron,
  isBroadcastJob,
  type CronWorkerEnv,
  type WorkerFetch,
} from "./cron-dispatch";

export interface WorkerEnv extends CronWorkerEnv {
  [key: string]: unknown;
}

export interface ScheduledContext {
  waitUntil(promise: Promise<unknown>): void;
}

export interface QueueMessage {
  body: unknown;
  ack(): void;
  retry(): void;
}

export interface QueueBatch {
  messages: QueueMessage[];
}

export function createWorkerEntrypoint(handler: WorkerFetch) {
  return {
    fetch(request: Request, env: WorkerEnv, ctx: ScheduledContext) {
      return handler.fetch(request, env, ctx);
    },

    async scheduled(_controller: unknown, env: WorkerEnv, ctx: ScheduledContext) {
      ctx.waitUntil(Promise.resolve(dispatchBroadcastCron(handler, env, ctx)));
    },

    async queue(batch: QueueBatch, env: WorkerEnv, ctx: ScheduledContext) {
      for (const message of batch.messages) {
        try {
          if (isBroadcastJob(message.body)) {
            const response = await dispatchBroadcastCron(handler, env, ctx);
            if (!response.ok) {
              message.retry();
              continue;
            }
          }
          message.ack();
        } catch {
          message.retry();
        }
      }
    },
  };
}
