# Broadcast cron worker (deprecated)

The main `wacrm` Cloudflare Worker now runs broadcast cron itself.

- `wrangler.toml` points `main` at `cloudflare-worker.ts`.
- Cloudflare cron (`* * * * *`) invokes that Worker's `scheduled()` handler.
- `scheduled()` calls `/api/cron/broadcasts` inside the same Worker with `CRON_SECRET`.
- The `wacrm-jobs` queue consumer also drains `broadcast.dispatch` jobs.

Do **not** deploy this standalone Worker. It previously called a Vercel URL through `VERCEL_BROADCAST_CRON_URL`, which does not match the Cloudflare production app.

Set `CRON_SECRET` on the main `wacrm` Worker:

```sh
npx wrangler secret put CRON_SECRET
```
