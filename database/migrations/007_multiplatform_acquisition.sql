-- MarketPilot 2.0.0 unified acquisition network (additive; preserves v1 tables).
create extension if not exists pgcrypto;
create table if not exists mp_channel_connections (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
 provider text not null check(provider in ('whatsapp','facebook','instagram','linkedin','tiktok','x','reddit','telegram','google_places','google_search')),
 external_account_id text, status text not null default 'not_configured' check(status in ('not_configured','authorized_unverified','awaiting_approval','verified','restricted','disconnected','error')),
 encrypted_credentials text, granted_scopes text[] not null default '{}', last_checked_at timestamptz, last_error text,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(workspace_id,provider)
);
create table if not exists mp_prospects (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
 display_name text not null, business_name text, source_platform text not null, source_reference text not null,
 source_url text, profile_url text, public_evidence jsonb not null default '{}', potential_products text[] not null default '{}',
 qualification_score integer not null default 0 check(qualification_score between 0 and 100), stage text not null default 'discovered',
 contact_channels jsonb not null default '{}', consent_status text not null default 'unknown' check(consent_status in ('unknown','opted_in','opted_out')),
 suppressed boolean not null default false, next_action text, metadata jsonb not null default '{}',
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(workspace_id,source_platform,source_reference)
);
create table if not exists mp_prospect_identities (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
 prospect_id uuid not null references mp_prospects(id) on delete cascade, provider text not null,
 external_identity text not null, confidence numeric(4,3) not null default 1 check(confidence between 0 and 1),
 verified boolean not null default false, created_at timestamptz not null default now(),
 unique(workspace_id,provider,external_identity)
);
create table if not exists mp_conversations (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
 prospect_id uuid not null references mp_prospects(id) on delete cascade, provider text not null,
 provider_conversation_id text, status text not null default 'open', last_message_at timestamptz,
 created_at timestamptz not null default now(), unique(workspace_id,provider,provider_conversation_id)
);
create table if not exists mp_messages (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
 prospect_id uuid not null references mp_prospects(id) on delete cascade, conversation_id uuid references mp_conversations(id) on delete set null,
 provider text not null, direction text not null check(direction in ('inbound','outbound')), body text not null,
 provider_message_id text, status text not null default 'queued', created_by uuid, created_at timestamptz not null default now(),
 unique(workspace_id,provider,provider_message_id)
);
create table if not exists mp_consent_records (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
 prospect_id uuid not null references mp_prospects(id) on delete cascade, channel text not null default 'all',
 status text not null check(status in ('opted_in','opted_out','unknown')), evidence text, recorded_by uuid,
 created_at timestamptz not null default now()
);
create table if not exists mp_discovery_runs (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
 source_platform text not null, query text not null, results_count integer not null default 0, saved_count integer not null default 0,
 created_by uuid, created_at timestamptz not null default now()
);
create table if not exists mp_operator_activity (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
 actor_user_id uuid, action_key text not null, outcome text not null, summary text not null, details jsonb not null default '{}',
 created_at timestamptz not null default now()
);
create table if not exists mp_autonomy_rules (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
 action_key text not null, authority text not null default 'approval' check(authority in ('prohibited','approval','autonomous')),
 daily_limit integer not null default 0 check(daily_limit>=0), enabled boolean not null default false,
 updated_by uuid, updated_at timestamptz not null default now(), unique(workspace_id,action_key)
);
create index if not exists mp_prospects_workspace_created on mp_prospects(workspace_id,created_at desc);
create index if not exists mp_messages_prospect_created on mp_messages(workspace_id,prospect_id,created_at desc);
create index if not exists mp_activity_workspace_created on mp_operator_activity(workspace_id,created_at desc);
create index if not exists mp_consent_prospect on mp_consent_records(workspace_id,prospect_id,created_at desc);
alter table mp_channel_connections enable row level security;
alter table mp_prospects enable row level security;
alter table mp_prospect_identities enable row level security;
alter table mp_conversations enable row level security;
alter table mp_messages enable row level security;
alter table mp_consent_records enable row level security;
alter table mp_discovery_runs enable row level security;
alter table mp_operator_activity enable row level security;
alter table mp_autonomy_rules enable row level security;
do $$ declare t text; begin
 foreach t in array array['mp_channel_connections','mp_prospects','mp_prospect_identities','mp_conversations','mp_messages','mp_consent_records','mp_discovery_runs','mp_operator_activity','mp_autonomy_rules'] loop
  execute format('drop policy if exists %I on %I',t||'_workspace_member',t);
  execute format('create policy %I on %I for all using (exists(select 1 from workspace_members wm where wm.workspace_id = %I.workspace_id and wm.user_id = auth.uid())) with check (exists(select 1 from workspace_members wm where wm.workspace_id = %I.workspace_id and wm.user_id = auth.uid()))',t||'_workspace_member',t,t,t);
 end loop;
end $$;
