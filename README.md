# Nexara WACRM

WhatsApp CRM rebuilt on **Nexara Foundation V1**: Cloudflare Workers via OpenNext, Cloudflare D1, JWT credentials, R2 media, and KV/Queues.

This branch currently contains **Milestone 1**:

- Provider-agnostic foundation (`src/core`, `src/shared`)
- Full multi-tenant D1 schema (`db/migrations/d1`)
- JWT auth, RBAC, and the Nexara Brand Kit shell
- In-app Meta Embedded Signup, manual connect fallback, WhatsApp Business Profile editor, and fail-closed webhook routing

Inbox, contacts, pipelines, broadcasts, automations, and flows land in later milestones on this same architecture.

## Local development

```bash
npm install
cp .env.example .env.local
npx wrangler d1 migrations apply DB --local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). If the database has no users, create the first workspace at `/signup`.

## Verification

```bash
npm run verify
npm test
npm run build
```

## Deploy

Configure D1 (`DB`), KV (`NEXARA_KV`), Queue (`NEXARA_QUEUE`), and R2 (`MEDIA_BUCKET`) in `wrangler.toml`, apply migrations, then:

```bash
npx wrangler d1 migrations apply DB
npm run deploy
```
