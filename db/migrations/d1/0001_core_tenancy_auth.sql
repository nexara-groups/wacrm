-- Nexara WACRM D1 baseline: tenancy, JWT credentials, invitations, audit.

create table if not exists tenants (
  id          text primary key,
  name        text not null,
  slug        text not null unique,
  created_at  text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at  text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

create table if not exists users (
  id               text primary key,
  email            text not null unique,
  password_hash    text not null,
  session_version  integer not null default 0,
  verified_at      text,
  created_at       text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at       text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

create table if not exists profiles (
  user_id       text not null,
  tenant_id     text not null,
  display_name  text,
  role          text not null default 'member'
                check (role in ('owner', 'admin', 'manager', 'member')),
  created_at    text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at    text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  primary key (user_id, tenant_id),
  foreign key (user_id) references users(id),
  foreign key (tenant_id) references tenants(id)
);

create index if not exists profiles_tenant_idx on profiles (tenant_id);
create index if not exists profiles_tenant_role_idx on profiles (tenant_id, role);

create table if not exists tenant_invitations (
  id           text primary key,
  tenant_id    text not null,
  email        text not null,
  role         text not null default 'member'
               check (role in ('admin', 'manager', 'member')),
  token_hash   text not null unique,
  invited_by   text,
  expires_at   text not null,
  accepted_at  text,
  created_at   text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  foreign key (tenant_id) references tenants(id)
);

create index if not exists tenant_invitations_tenant_idx on tenant_invitations (tenant_id);
create index if not exists tenant_invitations_email_idx on tenant_invitations (tenant_id, email);

create table if not exists platform_admins (
  user_id     text primary key,
  created_at  text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  foreign key (user_id) references users(id)
);

create table if not exists audit_logs (
  id             text primary key,
  tenant_id      text not null,
  actor_user_id  text,
  action         text not null,
  resource       text,
  metadata_json  text,
  created_at     text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  foreign key (tenant_id) references tenants(id)
);

create index if not exists audit_logs_tenant_idx on audit_logs (tenant_id, created_at);
