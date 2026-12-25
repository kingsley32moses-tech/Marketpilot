-- MarketPilot v2.0.0 native messaging inbox foundation.
-- Additive only: preserves existing Facebook, workspace, prospect and message records.
create extension if not exists pgcrypto;

alter table mp_channel_connections
  add column if not exists last_sync_at timestamptz,
  add column if not exists authorization_details jsonb not null default '{}'::jsonb;

-- Expand the existing catalog constraint without implying that catalogued providers are implemented.
alter table mp_channel_connections drop constraint if exists mp_channel_connections_provider_check;
alter table mp_channel_connections add constraint mp_channel_connections_provider_check
  check (provider in ('whatsapp','facebook','instagram','linkedin','tiktok','x','reddit','telegram','google_places','google_search','youtube','pinterest','snapchat','threads','email','webchat'));

alter table mp_conversations add column if not exists customer_notes text not null default '';
alter table mp_conversations
  add column if not exists assigned_to uuid,
  add column if not exists unread_count integer not null default 0 check (unread_count >= 0),
  add column if not exists updated_at timestamptz not null default now();

alter table mp_messages
  add column if not exists updated_at timestamptz not null default now(),
  add column if not exists delivered_at timestamptz,
  add column if not exists read_at timestamptz;

create table if not exists mp_platform_permissions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  provider text not null,
  permission text not null,
  status text not null default 'unknown' check (status in ('unknown','requested','granted','denied','expired')),
  checked_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(workspace_id, provider, permission)
);

create table if not exists mp_webhook_events (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid references workspaces(id) on delete cascade,
  provider text not null,
  provider_event_id text,
  event_type text not null,
  status text not null default 'received' check (status in ('received','processed','ignored','failed')),
  error_message text,
  payload_hash text,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  unique(provider, provider_event_id)
);
create index if not exists mp_webhook_events_workspace_time
  on mp_webhook_events(workspace_id, received_at desc);

create table if not exists mp_sync_history (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  provider text not null,
  sync_type text not null default 'webhook',
  status text not null default 'running' check (status in ('running','success','partial','failed')),
  records_received integer not null default 0,
  records_saved integer not null default 0,
  error_message text,
  started_at timestamptz not null default now(),
  completed_at timestamptz
);
create index if not exists mp_sync_history_workspace_time
  on mp_sync_history(workspace_id, provider, started_at desc);

create table if not exists mp_integration_logs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  provider text not null,
  level text not null default 'info' check (level in ('info','warning','error')),
  event text not null,
  message text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists mp_integration_logs_workspace_time
  on mp_integration_logs(workspace_id, provider, created_at desc);

create table if not exists mp_oauth_sessions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  user_id uuid not null,
  provider text not null,
  state_hash text not null unique,
  code_verifier text,
  redirect_uri text,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists mp_oauth_sessions_expiry on mp_oauth_sessions(expires_at);
alter table mp_oauth_sessions enable row level security;
revoke all on table mp_oauth_sessions from anon, authenticated;
grant all on table mp_oauth_sessions to service_role;

alter table mp_webhook_events enable row level security;
revoke all on table mp_webhook_events from anon, authenticated;
grant all on table mp_webhook_events to service_role;

do $$ declare t text; begin
  foreach t in array array['mp_platform_permissions','mp_sync_history','mp_integration_logs'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists %I on %I', t || '_workspace_member', t);
    execute format(
      'create policy %I on %I for all using (exists(select 1 from workspace_members wm where wm.workspace_id = %I.workspace_id and wm.user_id = auth.uid())) with check (exists(select 1 from workspace_members wm where wm.workspace_id = %I.workspace_id and wm.user_id = auth.uid()))',
      t || '_workspace_member', t, t, t
    );
  end loop;
end $$;

create index if not exists mp_conversations_workspace_last_message
  on mp_conversations(workspace_id, last_message_at desc);
create index if not exists mp_messages_conversation_time
  on mp_messages(workspace_id, conversation_id, created_at);
