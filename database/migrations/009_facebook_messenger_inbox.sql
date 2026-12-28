-- Facebook Page Messenger native inbox synchronization.
-- OAuth state is server-only; provider access tokens are stored in mp_integration_secrets.
create extension if not exists pgcrypto;

create table if not exists mp_fb_oauth_sessions (
  id uuid primary key default gen_random_uuid(),
  state_hash text not null unique,
  workspace_id uuid not null references workspaces(id) on delete cascade,
  user_id uuid not null,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  pending_token_hash text unique,
  encrypted_user_token text,
  available_pages jsonb not null default '[]'::jsonb,
  selected_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists mp_fb_oauth_expiry on mp_fb_oauth_sessions(expires_at);
alter table mp_fb_oauth_sessions enable row level security;
revoke all on table mp_fb_oauth_sessions from anon, authenticated;
grant all on table mp_fb_oauth_sessions to service_role;

-- Message attribution distinguishes AI, MarketPilot operators, customers and native Page inbox replies.
alter table mp_messages add column if not exists metadata jsonb not null default '{}'::jsonb;
create index if not exists mp_fb_messages_conversation_time on mp_messages(workspace_id,conversation_id,created_at) where provider='facebook';
comment on table mp_fb_oauth_sessions is 'Short-lived OAuth state and encrypted temporary Meta user token. Service-role only.';
comment on column mp_conversations.provider_conversation_id is 'For Facebook: page-scoped conversation key formatted as Page ID:PSID.';
