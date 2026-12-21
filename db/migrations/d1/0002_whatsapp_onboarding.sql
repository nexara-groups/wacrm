-- WhatsApp Business onboarding and Business Profile cache.

create table if not exists waba_connections (
  id                       text primary key,
  tenant_id                text not null,
  waba_id                  text not null,
  business_id              text,
  phone_number_id          text not null unique,
  display_phone_number     text,
  verified_name            text,
  encrypted_access_token   text not null,
  onboarding_method        text not null
                           check (onboarding_method in ('embedded_signup', 'manual')),
  status                   text not null default 'connected'
                           check (status in ('connected', 'disconnected', 'error')),
  token_expires_at         text,
  webhook_subscribed_at    text,
  created_at               text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at               text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  foreign key (tenant_id) references tenants(id)
);

create index if not exists waba_connections_tenant_idx on waba_connections (tenant_id);
create index if not exists waba_connections_tenant_status_idx on waba_connections (tenant_id, status);

create table if not exists whatsapp_business_profiles (
  tenant_id                 text not null,
  phone_number_id           text not null,
  about                     text,
  description               text,
  vertical                  text,
  address                   text,
  email                     text,
  websites_json             text,
  profile_picture_url       text,
  profile_picture_r2_key    text,
  last_synced_at            text,
  updated_at                text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  primary key (tenant_id, phone_number_id),
  foreign key (tenant_id) references tenants(id)
);

create index if not exists whatsapp_business_profiles_tenant_idx
  on whatsapp_business_profiles (tenant_id);
