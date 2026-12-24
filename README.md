# Nexara WACRM

WhatsApp CRM on **Nexara Foundation V1**: Cloudflare Workers via OpenNext, Cloudflare D1, JWT credentials, R2 media, and KV/Queues.

This branch contains all three milestones: foundation and Meta onboarding, core CRM/inbox/deals, and broadcasts, automations, billing, AI, and the public API.

## Local testing

```bash
npm install
cp .env.example .env.local
npx wrangler d1 migrations apply DB --local
npm run dev
```

1. Open [http://localhost:3000/signup](http://localhost:3000/signup) to create a workspace. The first account on an empty database becomes the platform admin.
2. Sign in at `/login`. Later public signups create isolated tenants and do not receive `/admin` access.
3. Owners and admins can add teammates at `/settings/team`.
4. Grant local credits at `/settings/billing` before sending WhatsApp messages.
5. Connect WhatsApp at `/settings/whatsapp`.

### Meta Embedded Signup (Dev Mode / App Review screencast)

Set these in `.env.local`:

- `NEXT_PUBLIC_META_APP_ID`
- `NEXT_PUBLIC_META_EMBEDDED_SIGNUP_CONFIG_ID`
- `META_APP_ID`
- `META_APP_SECRET`
- `META_WEBHOOK_VERIFY_TOKEN`

Then open `/settings/whatsapp`, launch Embedded Signup, and record the checklist on that page. Use **Manual / Dev Connect** with a System User token while Tech Provider review is pending.

Webhook URL: `https://<your-host>/api/whatsapp/webhook`

## Verification

```bash
npm run lint
npm run verify
npm test
npm run build
```

## Cloudflare deploy

Configure `DB`, `NEXARA_KV`, `NEXARA_QUEUE`, and `MEDIA_BUCKET` in `wrangler.toml`. Set secrets with `wrangler secret put` (`AUTH_SECRET`, `ENCRYPTION_KEY`, `META_APP_SECRET`, `CRON_SECRET`, AI keys, Razorpay keys). Then:

```bash
npx wrangler d1 migrations apply DB --remote
npm run deploy

Apply every file in `db/migrations/d1`, including `0007_template_rejection_reason.sql`, `0008_contact_opt_out.sql`, and `0009_message_error_details.sql`, before relying on rejected-template reasons, broadcast opt-out exclusions, or stored inbox failure reasons in production.
```

The main `wacrm` Worker runs `/api/cron/broadcasts` every minute through `cloudflare-worker.ts`. Set `CRON_SECRET` with `wrangler secret put`. If `CRON_SECRET` is unset the route returns 503. Do not deploy `workers/broadcast-cron`; that Worker targeted a Vercel URL and is deprecated. Apply `0009_message_error_details.sql` before relying on stored inbox failure reasons.
