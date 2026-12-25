-- MarketPilot autonomous operator control plane. Additive and workspace-scoped.
create table if not exists public.operator_authority_rules (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  action_key text not null,
  authority text not null default 'approval' check(authority in ('independent','approval','prohibited')),
  limits jsonb not null default '{}'::jsonb check(jsonb_typeof(limits)='object'),
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key(workspace_id,action_key)
);
create table if not exists public.operator_approvals (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  action_key text not null,
  subject text not null,
  proposed_action jsonb not null default '{}'::jsonb,
  rationale text not null default '',
  status text not null default 'pending' check(status in ('pending','approved','rejected','expired','canceled')),
  requested_by uuid references auth.users(id) on delete set null,
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create table if not exists public.operator_activity (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  job_id uuid references public.automation_jobs(id) on delete set null,
  action_key text not null,
  outcome text not null check(outcome in ('completed','pending_approval','blocked','failed','observation')),
  summary text not null,
  rationale text not null default '',
  rule_authority text not null default 'approval' check(rule_authority in ('independent','approval','prohibited','system')),
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists operator_approvals_queue_idx on public.operator_approvals(workspace_id,status,created_at desc);
create index if not exists operator_activity_feed_idx on public.operator_activity(workspace_id,created_at desc);
alter table public.operator_authority_rules enable row level security;
alter table public.operator_approvals enable row level security;
alter table public.operator_activity enable row level security;
drop policy if exists operator_rules_read on public.operator_authority_rules;
create policy operator_rules_read on public.operator_authority_rules for select to authenticated using(public.is_workspace_member(workspace_id));
drop policy if exists operator_rules_admin_write on public.operator_authority_rules;
create policy operator_rules_admin_write on public.operator_authority_rules for all to authenticated using(public.has_workspace_role(workspace_id,array['owner','admin'])) with check(public.has_workspace_role(workspace_id,array['owner','admin']));
drop policy if exists operator_approvals_read on public.operator_approvals;
create policy operator_approvals_read on public.operator_approvals for select to authenticated using(public.is_workspace_member(workspace_id));
drop policy if exists operator_approvals_admin_write on public.operator_approvals;
create policy operator_approvals_admin_write on public.operator_approvals for all to authenticated using(public.has_workspace_role(workspace_id,array['owner','admin'])) with check(public.has_workspace_role(workspace_id,array['owner','admin']));
drop policy if exists operator_activity_read on public.operator_activity;
create policy operator_activity_read on public.operator_activity for select to authenticated using(public.is_workspace_member(workspace_id));
revoke all on public.operator_authority_rules,public.operator_approvals,public.operator_activity from anon;
grant select,insert,update,delete on public.operator_authority_rules to authenticated;
grant select,insert,update on public.operator_approvals to authenticated;
grant select on public.operator_activity to authenticated;
grant select,insert,update on public.operator_activity to service_role;
grant select,insert,update on public.operator_approvals to service_role;
grant select on public.operator_authority_rules to service_role;
