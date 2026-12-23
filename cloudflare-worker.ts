/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-ignore `.open-next/worker.js` is generated at build time
import { default as handler } from "./.open-next/worker.js";
import { createWorkerEntrypoint } from "./src/worker/entrypoint";

export default createWorkerEntrypoint(handler);

// Re-export Durable Objects when the generated OpenNext worker includes them.
// @ts-ignore `.open-next/worker.js` is generated at build time
export { DOQueueHandler, DOShardedTagCache } from "./.open-next/worker.js";
