-- MarketPilot Business Growth Platform foundation (additive, workspace-scoped).
create extension if not exists pgcrypto;

create table if not exists public.ai_business_memory (
  workspace_id uuid primary key references public.workspaces(id) on delete cascade,
  profile jsonb not null default '{}'::jsonb check (jsonb_typeof(profile)='object'),
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);
create table if not exists public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  title text not null default 'AI CMO conversation',
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  conversation_id uuid not null references public.ai_conversations(id) on delete cascade,
  role text not null check(role in ('user','assistant')),
  content text not null check(length(content) between 1 and 12000),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create table if not exists public.growth_recommendations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  title text not null,
  opportunity text not null,
  rationale text not null,
  recommended_action text not null,
  expected_outcome text,
  resources_required text,
  priority text not null default 'medium' check(priority in ('low','medium','high')),
  measurement text,
  status text not null default 'suggested' check(status in ('suggested','accepted','dismissed','converted')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create table if not exists public.competitor_profiles (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null,
  website_url text,
  notes text not null default '',
  public_offerings jsonb not null default '[]'::jsonb,
  last_reviewed_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.marketing_budgets (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null,
  period text not null check(period in ('daily','monthly')),
  limit_amount numeric(14,2) not null check(limit_amount>=0),
  currency char(3) not null default 'MWK',
  active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create table if not exists public.marketing_workflows (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null,
  description text not null default '',
  definition jsonb not null default '{"nodes":[],"edges":[]}'::jsonb,
  status text not null default 'draft' check(status in ('draft','active','paused','archived')),
  created_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create table if not exists public.channel_connections (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  provider text not null,
  account_label text,
  status text not null default 'not_connected' check(status in ('not_connected','pending','connected','expired','error','disconnected')),
  provider_account_id text,
  scopes text[] not null default '{}',
  last_verified_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(workspace_id,provider,provider_account_id)
);
create table if not exists public.workspace_audit_events (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  event_type text not null,
  resource_type text,
  resource_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists ai_messages_conversation_idx on public.ai_messages(workspace_id,conversation_id,created_at);
create index if not exists growth_recommendations_workspace_idx on public.growth_recommendations(workspace_id,status,created_at desc);
create index if not exists competitor_profiles_workspace_idx on public.competitor_profiles(workspace_id,updated_at desc);
create index if not exists marketing_workflows_workspace_idx on public.marketing_workflows(workspace_id,status,updated_at desc);
create index if not exists audit_events_workspace_idx on public.workspace_audit_events(workspace_id,created_at desc);

alter table public.ai_business_memory enable row level security;
alter table public.ai_conversations enable row level security;
alter table public.ai_messages enable row level security;
alter table public.growth_recommendations enable row level security;
alter table public.competitor_profiles enable row level security;
alter table public.marketing_budgets enable row level security;
alter table public.marketing_workflows enable row level security;
alter table public.channel_connections enable row level security;
alter table public.workspace_audit_events enable row level security;

do $$ declare t text; begin
  foreach t in array array['ai_business_memory','ai_conversations','ai_messages','growth_recommendations','competitor_profiles','marketing_budgets','marketing_workflows','channel_connections','workspace_audit_events'] loop
    execute format('drop policy if exists %I on public.%I', t||'_member_read', t);
    execute format('create policy %I on public.%I for select to authenticated using (public.is_workspace_member(workspace_id))', t||'_member_read', t);
  end loop;
end $$;

-- Business memory: owners/admins edit the canonical profile; members can read it.
drop policy if exists ai_business_memory_admin_write on public.ai_business_memory;
create policy ai_business_memory_admin_write on public.ai_business_memory for all to authenticated
using(public.has_workspace_role(workspace_id,array['owner','admin']))
with check(public.has_workspace_role(workspace_id,array['owner','admin']));
-- Conversation and message writes are allowed to workspace contributors; analysts remain read-only.
drop policy if exists ai_conversations_contributor_write on public.ai_conversations;
create policy ai_conversations_contributor_write on public.ai_conversations for insert to authenticated
with check(public.has_workspace_role(workspace_id,array['owner','admin','member','operator']) and created_by=auth.uid());
drop policy if exists ai_messages_contributor_write on public.ai_messages;
create policy ai_messages_contributor_write on public.ai_messages for insert to authenticated
with check(public.has_workspace_role(workspace_id,array['owner','admin','member','operator']) and exists(select 1 from public.ai_conversations c where c.id=conversation_id and c.workspace_id=ai_messages.workspace_id));
-- Workspace contributors manage operational records; only admins can change connected-channel metadata or budgets.
do $$ begin
  create policy growth_recommendations_contributor_write on public.growth_recommendations for all to authenticated using(public.has_workspace_role(workspace_id,array['owner','admin','member','operator'])) with check(public.has_workspace_role(workspace_id,array['owner','admin','member','operator']));
  create policy competitor_profiles_contributor_write on public.competitor_profiles for all to authenticated using(public.has_workspace_role(workspace_id,array['owner','admin','member','operator'])) with check(public.has_workspace_role(workspace_id,array['owner','admin','member','operator']));
  create policy marketing_workflows_contributor_write on public.marketing_workflows for all to authenticated using(public.has_workspace_role(workspace_id,array['owner','admin','member','operator'])) with check(public.has_workspace_role(workspace_id,array['owner','admin','member','operator']));
  create policy marketing_budgets_admin_write on public.marketing_budgets for all to authenticated using(public.has_workspace_role(workspace_id,array['owner','admin'])) with check(public.has_workspace_role(workspace_id,array['owner','admin']));
exception when duplicate_object then null; end $$;
-- Audit records are append-only for workspace contributors; deletion is not granted.
drop policy if exists workspace_audit_contributor_insert on public.workspace_audit_events;
create policy workspace_audit_contributor_insert on public.workspace_audit_events for insert to authenticated
with check(public.has_workspace_role(workspace_id,array['owner','admin','member','operator']) and (actor_id is null or actor_id=auth.uid()));

revoke all on public.ai_business_memory,public.ai_conversations,public.ai_messages,public.growth_recommendations,public.competitor_profiles,public.marketing_budgets,public.marketing_workflows,public.channel_connections,public.workspace_audit_events from anon;
grant select,insert,update on public.ai_business_memory to authenticated;
grant select,insert on public.ai_conversations,public.ai_messages to authenticated;
grant select,insert,update,delete on public.growth_recommendations,public.competitor_profiles,public.marketing_workflows to authenticated;
grant select,insert,update on public.marketing_budgets to authenticated;
grant select on public.channel_connections to authenticated;
grant select,insert on public.workspace_audit_events to authenticated;
