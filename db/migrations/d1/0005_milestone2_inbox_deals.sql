-- Milestone 2 columns for inbox quoting, 24h window, and deal ownership.

alter table conversations add column last_customer_message_at text;

alter table messages add column reply_to_wamid text;
alter table messages add column payload_json text;

alter table deals add column owner_user_id text;

create index if not exists conversations_tenant_updated_idx on conversations (tenant_id, updated_at);
create index if not exists messages_tenant_created_idx on messages (tenant_id, created_at);
