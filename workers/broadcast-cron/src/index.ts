/**
 * Deprecated. Broadcast cron now runs on the main `wacrm` Worker via
 * `cloudflare-worker.ts` `scheduled()` and the `wacrm-jobs` queue consumer.
 * Do not deploy this Worker against a Vercel URL.
 */
const worker = {
  async scheduled(): Promise<void> {
    console.info("[broadcast-cron] No-op. The main wacrm Worker runs /api/cron/broadcasts.");
  },

  async fetch(): Promise<Response> {
    return new Response(
      "Deprecated. Broadcast cron runs on the main wacrm Worker. Do not deploy this Worker.",
      { status: 410 },
    );
  },
};

export default worker;
