-- Milestone 3: wallet reservation, AI caps, webhook delivery, automation config.

alter table tenant_wallets add column reserved_balance real not null default 0;

alter table automations add column config_json text;

alter table ai_configs add column system_prompt text;
alter table ai_configs add column daily_token_cap integer not null default 100000;
alter table ai_configs add column monthly_token_cap integer not null default 2000000;
alter table ai_configs add column daily_spend_cap real not null default 25;

alter table ai_usage_log add column model text;
alter table ai_usage_log add column cost real;
alter table ai_usage_log add column latency_ms integer;

alter table webhook_endpoints add column encrypted_secret text;

create table if not exists wallet_transactions (
  id              text primary key,
  tenant_id       text not null,
  type            text not null check (type in ('recharge', 'debit', 'adjustment', 'refund', 'reserve')),
  amount          real not null,
  balance_after   real not null,
  rate            real,
  reference_type  text,
  reference_id    text,
  note            text,
  created_by      text,
  created_at      text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  foreign key (tenant_id) references tenants(id)
);
create index if not exists wallet_transactions_tenant_idx on wallet_transactions (tenant_id, created_at);

create table if not exists webhook_delivery_logs (
  id              text primary key,
  tenant_id       text not null,
  endpoint_id     text not null,
  event_type      text not null,
  status          text not null,
  attempt         integer not null default 1,
  response_code   integer,
  error_message   text,
  created_at      text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  foreign key (tenant_id) references tenants(id)
);
create index if not exists webhook_delivery_logs_tenant_idx on webhook_delivery_logs (tenant_id, created_at);
