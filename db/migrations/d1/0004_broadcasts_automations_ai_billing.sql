-- Broadcasts, automations, flows, AI, API keys, webhooks, and billing.

create table if not exists broadcasts (
  id                   text primary key,
  tenant_id            text not null,
  name                 text not null,
  template_name        text not null,
  template_language    text not null default 'en_US',
  template_variables   text,
  audience_filter      text,
  scheduled_at         text,
  status               text not null default 'draft',
  total_recipients     integer not null default 0,
  sent_count           integer not null default 0,
  delivered_count      integer not null default 0,
  read_count           integer not null default 0,
  replied_count        integer not null default 0,
  failed_count         integer not null default 0,
  created_at           text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at           text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  foreign key (tenant_id) references tenants(id)
);
create index if not exists broadcasts_tenant_idx on broadcasts (tenant_id, status);

create table if not exists broadcast_recipients (
  id             text primary key,
  tenant_id      text not null,
  broadcast_id   text not null,
  contact_id     text not null,
  status         text not null default 'pending',
  wamid          text,
  sent_at        text,
  delivered_at   text,
  read_at        text,
  replied_at     text,
  error_message  text,
  created_at     text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  foreign key (tenant_id) references tenants(id)
);
create index if not exists broadcast_recipients_tenant_idx on broadcast_recipients (tenant_id, broadcast_id);

create table if not exists automations (
  id           text primary key,
  tenant_id    text not null,
  name         text not null,
  trigger_type text not null,
  is_active    integer not null default 0,
  created_at   text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at   text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  foreign key (tenant_id) references tenants(id)
);
create index if not exists automations_tenant_idx on automations (tenant_id);

create table if not exists automation_steps (
  id             text primary key,
  tenant_id      text not null,
  automation_id  text not null,
  position       integer not null default 0,
  step_type      text not null,
  config_json    text,
  created_at     text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  foreign key (tenant_id) references tenants(id)
);
create index if not exists automation_steps_tenant_idx on automation_steps (tenant_id, automation_id);

create table if not exists automation_logs (
  id             text primary key,
  tenant_id      text not null,
  automation_id  text not null,
  status         text not null,
  detail_json    text,
  created_at     text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  foreign key (tenant_id) references tenants(id)
);
create index if not exists automation_logs_tenant_idx on automation_logs (tenant_id, automation_id);

create table if not exists flows (
  id          text primary key,
  tenant_id   text not null,
  name        text not null,
  status      text not null default 'draft',
  created_at  text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at  text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  foreign key (tenant_id) references tenants(id)
);
create index if not exists flows_tenant_idx on flows (tenant_id);

create table if not exists flow_nodes (
  id          text primary key,
  tenant_id   text not null,
  flow_id     text not null,
  node_type   text not null,
  config_json text,
  position_x  real,
  position_y  real,
  created_at  text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  foreign key (tenant_id) references tenants(id)
);
create index if not exists flow_nodes_tenant_idx on flow_nodes (tenant_id, flow_id);

create table if not exists flow_runs (
  id          text primary key,
  tenant_id   text not null,
  flow_id     text not null,
  contact_id  text,
  status      text not null default 'running',
  state_json  text,
  created_at  text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at  text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  foreign key (tenant_id) references tenants(id)
);
create index if not exists flow_runs_tenant_idx on flow_runs (tenant_id, flow_id);

create table if not exists ai_configs (
  tenant_id              text primary key,
  provider               text,
  encrypted_api_key      text,
  model                  text,
  auto_reply_enabled     integer not null default 0,
  created_at             text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at             text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  foreign key (tenant_id) references tenants(id)
);

create table if not exists ai_knowledge_documents (
  id           text primary key,
  tenant_id    text not null,
  title        text not null,
  content      text,
  r2_key       text,
  created_at   text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  foreign key (tenant_id) references tenants(id)
);
create index if not exists ai_knowledge_documents_tenant_idx on ai_knowledge_documents (tenant_id);

create table if not exists ai_usage_log (
  id           text primary key,
  tenant_id    text not null,
  provider     text,
  tokens_in    integer,
  tokens_out   integer,
  created_at   text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  foreign key (tenant_id) references tenants(id)
);
create index if not exists ai_usage_log_tenant_idx on ai_usage_log (tenant_id, created_at);

create table if not exists api_keys (
  id           text primary key,
  tenant_id    text not null,
  name         text not null,
  key_prefix   text not null,
  key_hash     text not null unique,
  scopes_json  text,
  created_by   text,
  last_used_at text,
  revoked_at   text,
  created_at   text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  foreign key (tenant_id) references tenants(id)
);
create index if not exists api_keys_tenant_idx on api_keys (tenant_id);

create table if not exists webhook_endpoints (
  id           text primary key,
  tenant_id    text not null,
  url          text not null,
  secret_hash  text,
  events_json  text,
  is_active    integer not null default 1,
  created_at   text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  foreign key (tenant_id) references tenants(id)
);
create index if not exists webhook_endpoints_tenant_idx on webhook_endpoints (tenant_id);

create table if not exists tenant_wallets (
  tenant_id                  text primary key,
  balance                    real not null default 0,
  per_message_rate_override  real,
  low_balance_threshold      real not null default 0,
  updated_at                 text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  foreign key (tenant_id) references tenants(id)
);

create table if not exists credit_transactions (
  id              text primary key,
  tenant_id       text not null,
  type            text not null check (type in ('recharge', 'debit', 'adjustment', 'refund')),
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
create index if not exists credit_transactions_tenant_idx on credit_transactions (tenant_id, created_at);

create table if not exists recharge_orders (
  id            text primary key,
  tenant_id     text not null,
  amount        real not null,
  currency      text not null default 'INR',
  status        text not null default 'pending',
  provider      text,
  provider_ref  text,
  created_at    text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at    text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  foreign key (tenant_id) references tenants(id)
);
create index if not exists recharge_orders_tenant_idx on recharge_orders (tenant_id, status);

create table if not exists billing_settings (
  tenant_id                  text primary key,
  default_per_message_rate   real not null default 1.50,
  currency                   text not null default 'INR',
  credit_unit_value          real not null default 1.00,
  recharge_mode              text not null default 'manual',
  updated_at                 text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  foreign key (tenant_id) references tenants(id)
);
