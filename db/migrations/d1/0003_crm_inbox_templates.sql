-- CRM, inbox, and template tables for Milestones 2 and 3.

create table if not exists contacts (
  id           text primary key,
  tenant_id    text not null,
  phone        text not null,
  name         text,
  email        text,
  company      text,
  avatar_url   text,
  created_at   text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at   text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  unique (tenant_id, phone),
  foreign key (tenant_id) references tenants(id)
);
create index if not exists contacts_tenant_idx on contacts (tenant_id);
create index if not exists contacts_tenant_phone_idx on contacts (tenant_id, phone);

create table if not exists tags (
  id          text primary key,
  tenant_id   text not null,
  name        text not null,
  color       text not null default '#66A0CC',
  created_at  text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  unique (tenant_id, name),
  foreign key (tenant_id) references tenants(id)
);
create index if not exists tags_tenant_idx on tags (tenant_id);

create table if not exists contact_tags (
  id          text primary key,
  tenant_id   text not null,
  contact_id  text not null,
  tag_id      text not null,
  created_at  text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  unique (tenant_id, contact_id, tag_id),
  foreign key (tenant_id) references tenants(id),
  foreign key (contact_id) references contacts(id),
  foreign key (tag_id) references tags(id)
);
create index if not exists contact_tags_tenant_idx on contact_tags (tenant_id);
create index if not exists contact_tags_contact_idx on contact_tags (tenant_id, contact_id);

create table if not exists custom_fields (
  id             text primary key,
  tenant_id      text not null,
  field_name     text not null,
  field_type     text not null default 'text',
  field_options  text,
  created_at     text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  unique (tenant_id, field_name),
  foreign key (tenant_id) references tenants(id)
);
create index if not exists custom_fields_tenant_idx on custom_fields (tenant_id);

create table if not exists contact_custom_values (
  id               text primary key,
  tenant_id        text not null,
  contact_id       text not null,
  custom_field_id  text not null,
  value            text,
  created_at       text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  unique (tenant_id, contact_id, custom_field_id),
  foreign key (tenant_id) references tenants(id)
);
create index if not exists contact_custom_values_tenant_idx on contact_custom_values (tenant_id);

create table if not exists contact_notes (
  id          text primary key,
  tenant_id   text not null,
  contact_id  text not null,
  user_id     text,
  note_text   text not null,
  created_at  text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  foreign key (tenant_id) references tenants(id)
);
create index if not exists contact_notes_tenant_idx on contact_notes (tenant_id, contact_id);

create table if not exists conversations (
  id                  text primary key,
  tenant_id           text not null,
  contact_id          text not null,
  status              text not null default 'open'
                      check (status in ('open', 'pending', 'closed')),
  assigned_agent_id   text,
  last_message_text   text,
  last_message_at     text,
  unread_count        integer not null default 0,
  created_at          text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at          text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  foreign key (tenant_id) references tenants(id)
);
create index if not exists conversations_tenant_idx on conversations (tenant_id);
create index if not exists conversations_tenant_status_idx on conversations (tenant_id, status);

create table if not exists messages (
  id               text primary key,
  tenant_id        text not null,
  conversation_id  text not null,
  sender_type      text not null check (sender_type in ('customer', 'agent', 'bot')),
  sender_id        text,
  content_type     text not null default 'text',
  content_text     text,
  media_url        text,
  media_r2_key     text,
  template_name    text,
  wamid            text,
  status           text not null default 'sent',
  created_at       text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  foreign key (tenant_id) references tenants(id)
);
create index if not exists messages_tenant_idx on messages (tenant_id);
create index if not exists messages_conversation_idx on messages (tenant_id, conversation_id, created_at);
create index if not exists messages_wamid_idx on messages (tenant_id, wamid);

create table if not exists message_reactions (
  id          text primary key,
  tenant_id   text not null,
  message_id  text not null,
  actor_id    text,
  emoji       text not null,
  created_at  text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  foreign key (tenant_id) references tenants(id)
);
create index if not exists message_reactions_tenant_idx on message_reactions (tenant_id, message_id);

create table if not exists quick_replies (
  id          text primary key,
  tenant_id   text not null,
  title       text not null,
  body        text not null,
  created_at  text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  foreign key (tenant_id) references tenants(id)
);
create index if not exists quick_replies_tenant_idx on quick_replies (tenant_id);

create table if not exists message_templates (
  id               text primary key,
  tenant_id        text not null,
  name             text not null,
  category         text not null default 'Marketing',
  language         text not null default 'en_US',
  header_type      text,
  header_content   text,
  body_text        text not null,
  footer_text      text,
  buttons_json     text,
  status           text not null default 'Draft',
  meta_template_id text,
  created_at       text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at       text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  unique (tenant_id, name, language),
  foreign key (tenant_id) references tenants(id)
);
create index if not exists message_templates_tenant_idx on message_templates (tenant_id);

create table if not exists pipelines (
  id          text primary key,
  tenant_id   text not null,
  name        text not null,
  created_at  text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  foreign key (tenant_id) references tenants(id)
);
create index if not exists pipelines_tenant_idx on pipelines (tenant_id);

create table if not exists pipeline_stages (
  id           text primary key,
  tenant_id    text not null,
  pipeline_id  text not null,
  name         text not null,
  position     integer not null default 0,
  color        text not null default '#66A0CC',
  created_at   text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  foreign key (tenant_id) references tenants(id)
);
create index if not exists pipeline_stages_tenant_idx on pipeline_stages (tenant_id, pipeline_id);

create table if not exists deals (
  id                    text primary key,
  tenant_id             text not null,
  pipeline_id           text not null,
  stage_id              text not null,
  contact_id            text,
  conversation_id       text,
  title                 text not null,
  value                 real not null default 0,
  currency              text not null default 'USD',
  notes                 text,
  expected_close_date   text,
  status                text not null default 'active',
  created_at            text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at            text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  foreign key (tenant_id) references tenants(id)
);
create index if not exists deals_tenant_idx on deals (tenant_id);
create index if not exists deals_pipeline_idx on deals (tenant_id, pipeline_id);
