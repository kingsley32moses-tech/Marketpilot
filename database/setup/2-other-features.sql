begin;

-- ===== migrations/003_autonomous_marketing_engine.sql =====
-- MarketPilot persistent automation engine. Apply after 002_team_workspaces.sql.
-- Queue rows and schedules live in PostgreSQL, not in a browser or process memory.
create table if not exists public.automation_controls (
  workspace_id uuid primary key references public.workspaces(id) on delete cascade,
  enabled boolean not null default false,
  emergency_stop boolean not null default true,
  execution_mode text not null default 'approval' check (execution_mode in ('approval','permitted_auto')),
  daily_budget numeric(14,2) not null default 0 check (daily_budget >= 0),
  monthly_budget numeric(14,2) not null default 0 check (monthly_budget >= 0),
  approval_threshold numeric(14,2) not null default 0 check (approval_threshold >= 0),
  timezone text not null default 'Africa/Blantyre',
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

create table if not exists public.automation_jobs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  created_by uuid references auth.users(id) on delete set null,
  job_type text not null check (job_type in ('campaign_monitor','campaign_report','ai_recommendation','content_publish','lead_followup')),
  status text not null default 'scheduled' check (status in ('scheduled','queued','running','completed','failed','blocked','canceled')),
  payload jsonb not null default '{}'::jsonb check (jsonb_typeof(payload)='object'),
  idempotency_key text,
  run_at timestamptz not null default now(),
  repeat_seconds integer check (repeat_seconds is null or repeat_seconds between 60 and 2592000),
  attempts integer not null default 0,
  max_attempts integer not null default 5 check (max_attempts between 1 and 10),
  locked_at timestamptz,
  locked_by text,
  last_error text,
  result jsonb,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists automation_jobs_idempotency_idx on public.automation_jobs(workspace_id,idempotency_key) where idempotency_key is not null;
create index if not exists automation_jobs_due_idx on public.automation_jobs(status,run_at) where status in ('scheduled','queued');
create index if not exists automation_jobs_workspace_idx on public.automation_jobs(workspace_id,created_at desc);

create table if not exists public.automation_events (
  id bigint generated always as identity primary key,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  job_id uuid references public.automation_jobs(id) on delete set null,
  event_type text not null,
  severity text not null default 'info' check (severity in ('info','warning','error')),
  message text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists automation_events_workspace_idx on public.automation_events(workspace_id,created_at desc);

create table if not exists public.automation_worker_heartbeats (
  worker_id text primary key,
  status text not null,
  last_seen_at timestamptz not null default now(),
  details jsonb not null default '{}'::jsonb
);

alter table public.automation_controls enable row level security;
alter table public.automation_jobs enable row level security;
alter table public.automation_events enable row level security;
alter table public.automation_worker_heartbeats enable row level security;

drop policy if exists automation_controls_read on public.automation_controls;
create policy automation_controls_read on public.automation_controls for select to authenticated using(public.is_workspace_member(workspace_id));
drop policy if exists automation_jobs_read on public.automation_jobs;
create policy automation_jobs_read on public.automation_jobs for select to authenticated using(public.is_workspace_member(workspace_id));
drop policy if exists automation_events_read on public.automation_events;
create policy automation_events_read on public.automation_events for select to authenticated using(public.is_workspace_member(workspace_id));
revoke all on public.automation_controls,public.automation_jobs,public.automation_events,public.automation_worker_heartbeats from anon,authenticated;
grant select on public.automation_controls,public.automation_jobs,public.automation_events to authenticated;
grant select,insert,update on public.automation_worker_heartbeats to service_role;
grant select,insert,update on public.automation_jobs,public.automation_events,public.automation_controls to service_role;

create or replace function public.configure_marketing_engine(
  p_workspace_id uuid,p_enabled boolean,p_emergency_stop boolean,p_execution_mode text,
  p_daily_budget numeric,p_monthly_budget numeric,p_approval_threshold numeric,p_timezone text default 'Africa/Blantyre'
) returns public.automation_controls
language plpgsql security definer set search_path=public,auth as $$
declare r public.automation_controls;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not public.has_workspace_role(p_workspace_id,array['owner','admin']) then raise exception 'Only workspace owners and admins can configure automation'; end if;
  if p_execution_mode not in ('approval','permitted_auto') then raise exception 'Invalid execution mode'; end if;
  if p_daily_budget < 0 or p_monthly_budget < 0 or p_approval_threshold < 0 then raise exception 'Budgets cannot be negative'; end if;
  if p_enabled and p_emergency_stop then raise exception 'Disable the emergency stop before starting automation'; end if;
  if p_enabled and not exists(select 1 from public.workspace_subscriptions s where s.workspace_id=p_workspace_id and s.status in ('active','trialing') and (s.current_period_end is null or s.current_period_end>now())) then raise exception 'An active workspace subscription is required'; end if;
  insert into public.automation_controls(workspace_id,enabled,emergency_stop,execution_mode,daily_budget,monthly_budget,approval_threshold,timezone,updated_by,updated_at)
  values(p_workspace_id,p_enabled,p_emergency_stop,p_execution_mode,p_daily_budget,p_monthly_budget,p_approval_threshold,coalesce(nullif(p_timezone,''),'Africa/Blantyre'),auth.uid(),now())
  on conflict(workspace_id) do update set enabled=excluded.enabled,emergency_stop=excluded.emergency_stop,execution_mode=excluded.execution_mode,daily_budget=excluded.daily_budget,monthly_budget=excluded.monthly_budget,approval_threshold=excluded.approval_threshold,timezone=excluded.timezone,updated_by=auth.uid(),updated_at=now()
  returning * into r;
  if not p_enabled or p_emergency_stop then
    update public.automation_jobs set status='canceled',updated_at=now(),last_error='Canceled because workspace automation was paused or emergency-stopped'
    where workspace_id=p_workspace_id and status in ('scheduled','queued');
  end if;
  insert into public.automation_events(workspace_id,event_type,severity,message)
  values(p_workspace_id,'engine_configuration','info',case when p_enabled then 'Marketing engine enabled' else 'Marketing engine paused' end);
  return r;
end $$;

create or replace function public.enqueue_automation_job(
  p_workspace_id uuid,p_job_type text,p_payload jsonb,p_run_at timestamptz default now(),
  p_idempotency_key text default null,p_repeat_seconds integer default null
) returns uuid language plpgsql security definer set search_path=public,auth as $$
declare jid uuid; plan_name text; job_limit integer; month_count integer; control public.automation_controls;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not public.has_workspace_role(p_workspace_id,array['owner','admin','member','operator']) then raise exception 'You do not have permission to schedule automation'; end if;
  if p_job_type not in ('campaign_monitor','campaign_report','ai_recommendation','content_publish','lead_followup') then raise exception 'Unsupported automation job type'; end if;
  if jsonb_typeof(coalesce(p_payload,'{}'::jsonb)) is distinct from 'object' then raise exception 'Job payload must be an object'; end if;
  if p_run_at < now()-interval '1 minute' or p_run_at > now()+interval '90 days' then raise exception 'Schedule must be within the next 90 days'; end if;
  if p_repeat_seconds is not null and p_repeat_seconds not between 60 and 2592000 then raise exception 'Recurring interval must be between 1 minute and 30 days'; end if;
  select * into control from public.automation_controls where workspace_id=p_workspace_id;
  if not found or not control.enabled or control.emergency_stop then raise exception 'Marketing automation is paused for this workspace'; end if;
  if not exists(select 1 from public.workspace_subscriptions s where s.workspace_id=p_workspace_id and s.status in ('active','trialing') and (s.current_period_end is null or s.current_period_end>now())) then raise exception 'Workspace subscription is not active'; end if;
  select plan into plan_name from public.workspace_subscriptions where workspace_id=p_workspace_id;
  job_limit := case plan_name when 'business' then 10000 when 'professional' then 2000 else 50 end;
  select count(*) into month_count from public.automation_jobs where workspace_id=p_workspace_id and created_at>=date_trunc('month',now()) and status<>'canceled';
  if month_count>=job_limit then raise exception 'Monthly automation task allowance reached for this plan'; end if;
  insert into public.automation_jobs(workspace_id,created_by,job_type,status,payload,idempotency_key,run_at,repeat_seconds)
  values(p_workspace_id,auth.uid(),p_job_type,case when p_run_at<=now() then 'queued' else 'scheduled' end,coalesce(p_payload,'{}'::jsonb),nullif(p_idempotency_key,''),p_run_at,p_repeat_seconds)
  on conflict(workspace_id,idempotency_key) where idempotency_key is not null do update set id=automation_jobs.id
  returning id into jid;
  return jid;
end $$;

create or replace function public.claim_automation_job(p_worker_id text)
returns setof public.automation_jobs language plpgsql security definer set search_path=public as $$
declare r public.automation_jobs;
begin
  -- Recover abandoned locks after worker crashes/redeploys.
  update public.automation_jobs set status='queued',locked_at=null,locked_by=null,updated_at=now(),last_error='Recovered expired worker lock'
  where status='running' and locked_at<now()-interval '10 minutes';
  with candidate as (
    select j.id from public.automation_jobs j join public.automation_controls c on c.workspace_id=j.workspace_id
    join public.workspace_subscriptions s on s.workspace_id=j.workspace_id
    where j.status in ('scheduled','queued') and j.run_at<=now() and c.enabled and not c.emergency_stop
      and s.status in ('active','trialing') and (s.current_period_end is null or s.current_period_end>now())
    order by j.run_at,j.created_at for update of j skip locked limit 1
  )
  update public.automation_jobs j set status='running',attempts=attempts+1,locked_at=now(),locked_by=p_worker_id,updated_at=now()
  from candidate where j.id=candidate.id returning j.* into r;
  if found then return next r; end if;
end $$;

create or replace function public.complete_automation_job(p_job_id uuid,p_worker_id text,p_result jsonb default '{}'::jsonb)
returns void language plpgsql security definer set search_path=public as $$
declare j public.automation_jobs;
begin
  update public.automation_jobs set status=case when repeat_seconds is not null and exists(select 1 from public.automation_controls c where c.workspace_id=automation_jobs.workspace_id and c.enabled and not c.emergency_stop) then 'scheduled' else 'completed' end,
    run_at=case when repeat_seconds is not null and exists(select 1 from public.automation_controls c where c.workspace_id=automation_jobs.workspace_id and c.enabled and not c.emergency_stop) then now()+make_interval(secs=>repeat_seconds) else run_at end,
    attempts=case when repeat_seconds is not null and exists(select 1 from public.automation_controls c where c.workspace_id=automation_jobs.workspace_id and c.enabled and not c.emergency_stop) then 0 else attempts end,
    locked_at=null,locked_by=null,result=coalesce(p_result,'{}'::jsonb),completed_at=case when repeat_seconds is null or not exists(select 1 from public.automation_controls c where c.workspace_id=automation_jobs.workspace_id and c.enabled and not c.emergency_stop) then now() else completed_at end,updated_at=now()
  where id=p_job_id and status='running' and locked_by=p_worker_id returning * into j;
  if not found then raise exception 'Job lock was lost before completion'; end if;
end $$;

create or replace function public.fail_automation_job(p_job_id uuid,p_worker_id text,p_error text,p_blocked boolean default false)
returns void language plpgsql security definer set search_path=public as $$
declare j public.automation_jobs;
begin
  select * into j from public.automation_jobs where id=p_job_id and status='running' and locked_by=p_worker_id for update;
  if not found then raise exception 'Job lock was lost before failure update'; end if;
  update public.automation_jobs set status=case when p_blocked then 'blocked' when attempts>=max_attempts then 'failed' when not exists(select 1 from public.automation_controls c where c.workspace_id=automation_jobs.workspace_id and c.enabled and not c.emergency_stop) then 'canceled' else 'scheduled' end,
    run_at=case when p_blocked or attempts>=max_attempts or not exists(select 1 from public.automation_controls c where c.workspace_id=automation_jobs.workspace_id and c.enabled and not c.emergency_stop) then run_at else now()+make_interval(secs=>least(3600,30*power(2,greatest(attempts-1,0))::integer)) end,
    locked_at=null,locked_by=null,last_error=left(coalesce(p_error,'Execution failed'),1000),updated_at=now()
  where id=p_job_id;
  insert into public.automation_events(workspace_id,job_id,event_type,severity,message,details)
  values(j.workspace_id,j.id,'job_failure',case when p_blocked then 'warning' else 'error' end,left(coalesce(p_error,'Execution failed'),500),jsonb_build_object('attempt',j.attempts,'blocked',p_blocked));
end $$;

create or replace function public.worker_heartbeat(p_worker_id text,p_status text,p_details jsonb default '{}'::jsonb)
returns void language plpgsql security definer set search_path=public as $$
begin
  insert into public.automation_worker_heartbeats(worker_id,status,last_seen_at,details) values(p_worker_id,p_status,now(),coalesce(p_details,'{}'::jsonb))
  on conflict(worker_id) do update set status=excluded.status,last_seen_at=now(),details=excluded.details;
end $$;

revoke all on function public.configure_marketing_engine(uuid,boolean,boolean,text,numeric,numeric,numeric,text) from public,anon;
revoke all on function public.enqueue_automation_job(uuid,text,jsonb,timestamptz,text,integer) from public,anon;
revoke all on function public.claim_automation_job(text) from public,anon,authenticated;
revoke all on function public.complete_automation_job(uuid,text,jsonb) from public,anon,authenticated;
revoke all on function public.fail_automation_job(uuid,text,text,boolean) from public,anon,authenticated;
revoke all on function public.worker_heartbeat(text,text,jsonb) from public,anon,authenticated;
grant execute on function public.configure_marketing_engine(uuid,boolean,boolean,text,numeric,numeric,numeric,text) to authenticated;
grant execute on function public.enqueue_automation_job(uuid,text,jsonb,timestamptz,text,integer) to authenticated;
grant execute on function public.claim_automation_job(text) to service_role;
grant execute on function public.complete_automation_job(uuid,text,jsonb) to service_role;
grant execute on function public.fail_automation_job(uuid,text,text,boolean) to service_role;
grant execute on function public.worker_heartbeat(text,text,jsonb) to service_role;

insert into public.automation_controls(workspace_id,timezone)
select id,timezone from public.workspaces on conflict(workspace_id) do nothing;

create or replace function public.get_marketing_engine_health(p_workspace_id uuid)
returns table(worker_status text,last_seen_at timestamptz,details jsonb)
language plpgsql security definer set search_path=public as $$
begin
  if auth.uid() is null or not public.is_workspace_member(p_workspace_id) then raise exception 'Workspace access denied'; end if;
  return query select h.status,h.last_seen_at,h.details from public.automation_worker_heartbeats h order by h.last_seen_at desc limit 1;
end $$;
revoke all on function public.get_marketing_engine_health(uuid) from public,anon;
grant execute on function public.get_marketing_engine_health(uuid) to authenticated;

-- Meter actual worker claims (including retries and recurring runs), not just job rows.
create table if not exists public.automation_usage_monthly (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  month_start date not null,
  jobs_executed integer not null default 0 check (jobs_executed >= 0),
  updated_at timestamptz not null default now(),
  primary key(workspace_id,month_start)
);
alter table public.automation_usage_monthly enable row level security;
drop policy if exists automation_usage_read on public.automation_usage_monthly;
create policy automation_usage_read on public.automation_usage_monthly for select to authenticated using(public.is_workspace_member(workspace_id));
revoke all on public.automation_usage_monthly from anon,authenticated;
grant select on public.automation_usage_monthly to authenticated;
grant select,insert,update on public.automation_usage_monthly to service_role;

create or replace function public.claim_automation_job(p_worker_id text)
returns setof public.automation_jobs language plpgsql security definer set search_path=public as $$
declare r public.automation_jobs; plan_name text; job_limit integer; month_day date := date_trunc('month',now())::date;
begin
  update public.automation_jobs set status='queued',locked_at=null,locked_by=null,updated_at=now(),last_error='Recovered expired worker lock'
  where status='running' and locked_at<now()-interval '10 minutes';
  update public.automation_jobs j set status='blocked',last_error='Monthly worker execution allowance reached for this plan',updated_at=now()
  from public.workspace_subscriptions s
  join public.automation_controls c on c.workspace_id=s.workspace_id
  left join public.automation_usage_monthly u on u.workspace_id=s.workspace_id and u.month_start=month_day
  where j.workspace_id=s.workspace_id and j.status in ('scheduled','queued') and j.run_at<=now()
    and c.enabled and not c.emergency_stop and s.status in ('active','trialing')
    and coalesce(u.jobs_executed,0)>=case s.plan when 'business' then 10000 when 'professional' then 2000 else 50 end;
  with candidate as (
    select j.id,s.plan from public.automation_jobs j
    join public.automation_controls c on c.workspace_id=j.workspace_id
    join public.workspace_subscriptions s on s.workspace_id=j.workspace_id
    left join public.automation_usage_monthly u on u.workspace_id=j.workspace_id and u.month_start=month_day
    where j.status in ('scheduled','queued') and j.run_at<=now() and c.enabled and not c.emergency_stop
      and s.status in ('active','trialing') and (s.current_period_end is null or s.current_period_end>now())
      and coalesce(u.jobs_executed,0) < case s.plan when 'business' then 10000 when 'professional' then 2000 else 50 end
    order by j.run_at,j.created_at for update of j skip locked limit 1
  )
  update public.automation_jobs j set status='running',attempts=attempts+1,locked_at=now(),locked_by=p_worker_id,updated_at=now()
  from candidate where j.id=candidate.id returning j.* into r;
  if found then
    insert into public.automation_usage_monthly(workspace_id,month_start,jobs_executed)
    values(r.workspace_id,month_day,1)
    on conflict(workspace_id,month_start) do update set jobs_executed=automation_usage_monthly.jobs_executed+1,updated_at=now();
    return next r;
  end if;
end $$;
revoke all on function public.claim_automation_job(text) from public,anon,authenticated;
grant execute on function public.claim_automation_job(text) to service_role;

grant select on public.workspace_documents to service_role;


-- ===== migrations/004_business_growth_platform.sql =====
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


-- ===== migrations/005_workflow_builder_worker_access.sql =====
-- MarketPilot v1.7: allow the isolated service-role worker to validate saved workflows.
-- The worker reads only; workflow authoring remains protected by migration 004 RLS.
grant select on public.marketing_workflows to service_role;


-- ===== migrations/006_autonomous_operator_control.sql =====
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


-- ===== migrations/007_multiplatform_acquisition.sql =====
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


-- ===== migrations/008_server_only_integration_secrets.sql =====
-- Move encrypted provider credentials out of the workspace-readable metadata table.
-- The service-role key is used only by the backend; never expose it to Vite/client code.
create table if not exists mp_integration_secrets (
  workspace_id uuid not null references workspaces(id) on delete cascade,
  provider text not null,
  encrypted_credentials text not null,
  updated_at timestamptz not null default now(),
  primary key (workspace_id, provider)
);

-- Preserve existing encrypted values during upgrade, then remove the secret column
-- from the table that authenticated workspace users can query.
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'mp_channel_connections'
      and column_name = 'encrypted_credentials'
  ) then
    execute 'insert into mp_integration_secrets(workspace_id,provider,encrypted_credentials,updated_at) '
         || 'select workspace_id,provider,encrypted_credentials,coalesce(updated_at,now()) '
         || 'from mp_channel_connections where encrypted_credentials is not null '
         || 'on conflict (workspace_id,provider) do update set '
         || 'encrypted_credentials=excluded.encrypted_credentials, updated_at=excluded.updated_at';
    alter table mp_channel_connections drop column encrypted_credentials;
  end if;
end $$;

alter table mp_integration_secrets enable row level security;
revoke all on table mp_integration_secrets from anon, authenticated;
-- Intentionally no authenticated policies: only the server service-role client can access secrets.
grant all on table mp_integration_secrets to service_role;

-- Ensure the metadata table never contains secret material and remains workspace scoped.
comment on table mp_integration_secrets is 'Encrypted OAuth/API credentials. Server service-role access only.';


-- ===== migrations/009_facebook_messenger_inbox.sql =====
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


-- ===== migrations/010_native_messaging_webhooks.sql =====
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


-- ===== migrations/011_ai_image_studio.sql =====
-- Apply in the existing MarketPilot Supabase project.
create extension if not exists pgcrypto;
create table if not exists public.mp_generated_images (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.workspaces(id) on delete cascade,
 created_by uuid not null references auth.users(id) on delete cascade,
 prompt text not null check(char_length(prompt) between 1 and 8000),
 action text not null check(action in ('generate','edit')),
 model text not null,
 size text not null default '1024x1024', quality text not null default 'medium',
 format text not null default 'png', storage_path text not null unique,
 created_at timestamptz not null default now()
);
create index if not exists mp_generated_images_workspace_time on public.mp_generated_images(workspace_id,created_at desc);
alter table public.mp_generated_images enable row level security;
drop policy if exists mp_generated_images_member_read on public.mp_generated_images;
create policy mp_generated_images_member_read on public.mp_generated_images for select to authenticated using(public.is_workspace_member(workspace_id));
drop policy if exists mp_generated_images_contributor_insert on public.mp_generated_images;
create policy mp_generated_images_contributor_insert on public.mp_generated_images for insert to authenticated with check(created_by=auth.uid() and exists(select 1 from public.workspace_members wm where wm.workspace_id=mp_generated_images.workspace_id and wm.user_id=auth.uid() and wm.role in ('owner','admin','member','operator')));
drop policy if exists mp_generated_images_owner_delete on public.mp_generated_images;
create policy mp_generated_images_owner_delete on public.mp_generated_images for delete to authenticated using(created_by=auth.uid() or exists(select 1 from public.workspace_members wm where wm.workspace_id=mp_generated_images.workspace_id and wm.user_id=auth.uid() and wm.role in ('owner','admin')));
grant select,insert,delete on public.mp_generated_images to authenticated;
revoke all on public.mp_generated_images from anon;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('marketpilot-images','marketpilot-images',false,12582912,array['image/png','image/jpeg','image/webp']) on conflict(id) do update set public=false,file_size_limit=12582912,allowed_mime_types=array['image/png','image/jpeg','image/webp'];
drop policy if exists marketpilot_images_member_read on storage.objects;
create policy marketpilot_images_member_read on storage.objects for select to authenticated using(bucket_id='marketpilot-images' and exists(select 1 from public.workspace_members wm where wm.workspace_id=(storage.foldername(name))[1]::uuid and wm.user_id=auth.uid()));
drop policy if exists marketpilot_images_contributor_insert on storage.objects;
create policy marketpilot_images_contributor_insert on storage.objects for insert to authenticated with check(bucket_id='marketpilot-images' and (storage.foldername(name))[2]=auth.uid()::text and exists(select 1 from public.workspace_members wm where wm.workspace_id=(storage.foldername(name))[1]::uuid and wm.user_id=auth.uid() and wm.role in ('owner','admin','member','operator')));
drop policy if exists marketpilot_images_owner_delete on storage.objects;
create policy marketpilot_images_owner_delete on storage.objects for delete to authenticated using(bucket_id='marketpilot-images' and (storage.foldername(name))[2]=auth.uid()::text);


-- ===== migrations/012_marketing_projects_budget_guard.sql =====
-- Marketing projects, campaign approval gate and budget guard. Requires 002.
create table public.mp_projects (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null check (length(trim(name))>0),
  objective text not null default '',
  budget numeric(14,2) not null check (budget>=0),
  currency char(3) not null default 'MWK',
  created_at timestamptz not null default now(),
  unique (id,workspace_id)
);
create table public.mp_campaigns (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  project_id uuid not null,
  name text not null,
  channel text not null,
  first_message text not null default '',
  total_limit numeric(14,2) not null check (total_limit>=0),
  daily_limit numeric(14,2) not null check (daily_limit>=0),
  weekly_limit numeric(14,2) not null check (weekly_limit>=0),
  status text not null default 'draft' check (status in ('draft','approved','active','paused','completed','cancelled')),
  approved_by uuid, approved_at timestamptz,
  foreign key (project_id,workspace_id) references public.mp_projects(id,workspace_id) on delete cascade
);
create table public.mp_spend (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.mp_campaigns(id) on delete restrict,
  idempotency_key text not null,
  amount numeric(14,2) not null check (amount>=0),
  status text not null default 'reserved' check (status in ('reserved','settled','released')),
  created_at timestamptz not null default now(),
  unique (campaign_id,idempotency_key)
);
create index on public.mp_projects(workspace_id);
create index on public.mp_campaigns(project_id);
create index on public.mp_spend(campaign_id,created_at);

create function public.mp_role(w uuid) returns text language sql stable security definer set search_path=public as
$$ select role from workspace_members where workspace_id=w and user_id=auth.uid() $$;

alter table public.mp_projects enable row level security;
alter table public.mp_campaigns enable row level security;
alter table public.mp_spend enable row level security;
create policy read on public.mp_projects for select using (mp_role(workspace_id) is not null);
create policy read on public.mp_campaigns for select using (mp_role(workspace_id) is not null);
create policy read on public.mp_spend for select using (exists(select 1 from mp_campaigns c where c.id=campaign_id));
create policy add on public.mp_projects for insert with check (mp_role(workspace_id) in ('owner','admin','member'));
create policy edit on public.mp_projects for update using (mp_role(workspace_id) in ('owner','admin','member'));
create policy add on public.mp_campaigns for insert with check (mp_role(workspace_id) in ('owner','admin','member'));
create policy edit on public.mp_campaigns for update using (mp_role(workspace_id) in ('owner','admin','member'));

-- Clients can never write status, approval or spend directly.
revoke all on public.mp_projects,public.mp_campaigns,public.mp_spend from anon,authenticated;
grant select on public.mp_projects,public.mp_campaigns,public.mp_spend to authenticated;
grant insert (workspace_id,name,objective,budget,currency), update (name,objective) on public.mp_projects to authenticated;
grant insert (workspace_id,project_id,name,channel,first_message,total_limit,daily_limit,weekly_limit),
  update (name,channel,first_message,total_limit,daily_limit,weekly_limit) on public.mp_campaigns to authenticated;

-- Any material edit voids approval.
create function public.mp_void_approval() returns trigger language plpgsql as $$
begin
  if (new.channel,new.first_message,new.total_limit,new.daily_limit,new.weekly_limit)
     is distinct from (old.channel,old.first_message,old.total_limit,old.daily_limit,old.weekly_limit) then
    new.status:='draft'; new.approved_by:=null; new.approved_at:=null;
  end if;
  return new;
end $$;
create trigger mp_void before update on public.mp_campaigns for each row execute function public.mp_void_approval();

create function public.mp_set_status(p_id uuid,p_status text) returns void language plpgsql security definer set search_path=public as $$
declare c mp_campaigns;
begin
  select * into c from mp_campaigns where id=p_id for update;
  if c.id is null or coalesce(mp_role(c.workspace_id),'') not in ('owner','admin') then raise exception 'not allowed'; end if;
  if not coalesce((c.status='draft' and p_status='approved' and trim(c.first_message)<>'')
    or (c.status in ('approved','paused') and p_status='active')
    or (c.status='active' and p_status in ('paused','completed'))
    or (c.status not in ('completed','cancelled') and p_status='cancelled'),false) then
    raise exception 'invalid transition % to %',c.status,p_status; end if;
  update mp_campaigns set status=p_status,
    approved_by=case when p_status='approved' then auth.uid() else approved_by end,
    approved_at=case when p_status='approved' then now() else approved_at end where id=p_id;
end $$;

-- Worker calls this BEFORE any paid action. Project row lock serialises concurrent reservations.
create function public.mp_reserve_spend(p_campaign uuid,p_amount numeric,p_key text) returns uuid language plpgsql security definer set search_path=public as $$
declare c mp_campaigns; p mp_projects; s mp_spend; tz text; day0 timestamptz; week0 timestamptz; new_id uuid;
begin
  if p_amount is null or p_amount<=0 then raise exception 'invalid amount'; end if;
  select * into c from mp_campaigns where id=p_campaign;
  select * into p from mp_projects where id=c.project_id for update;
  select * into c from mp_campaigns where id=p_campaign for update;
  if c.status is distinct from 'active' then raise exception 'campaign not active'; end if;
  select * into s from mp_spend where campaign_id=c.id and idempotency_key=p_key;
  if s.id is not null then
    if s.status='reserved' and s.amount=p_amount then return s.id; end if;
    raise exception 'idempotency key already used';
  end if;
  select timezone into tz from workspaces where id=c.workspace_id;
  day0:=date_trunc('day',now() at time zone tz) at time zone tz;
  week0:=date_trunc('week',now() at time zone tz) at time zone tz;
  if (select coalesce(sum(amount),0)+p_amount>c.total_limit
        or coalesce(sum(amount) filter (where created_at>=day0),0)+p_amount>c.daily_limit
        or coalesce(sum(amount) filter (where created_at>=week0),0)+p_amount>c.weekly_limit
      from mp_spend where campaign_id=c.id and status<>'released')
    or (select coalesce(sum(x.amount),0)+p_amount>p.budget from mp_spend x join mp_campaigns k on k.id=x.campaign_id
        where k.project_id=p.id and x.status<>'released')
  then raise exception 'budget limit exceeded'; end if;
  insert into mp_spend(campaign_id,idempotency_key,amount) values(c.id,p_key,p_amount) returning id into new_id;
  return new_id;
end $$;

-- Record the provider's real charge (0 releases). An overcharge is recorded and pauses the campaign.
create function public.mp_settle_spend(p_id uuid,p_actual numeric) returns void language plpgsql security definer set search_path=public as $$
declare s mp_spend;
begin
  select * into s from mp_spend where id=p_id for update;
  if s.status is distinct from 'reserved' or p_actual is null or p_actual<0 then raise exception 'cannot settle'; end if;
  update mp_spend set amount=p_actual, status=case when p_actual=0 then 'released' else 'settled' end where id=p_id;
  if p_actual>s.amount then update mp_campaigns set status='paused' where id=s.campaign_id and status='active'; end if;
end $$;

revoke all on function public.mp_set_status(uuid,text),public.mp_reserve_spend(uuid,numeric,text),public.mp_settle_spend(uuid,numeric) from public,anon,authenticated;
grant execute on function public.mp_set_status(uuid,text) to authenticated;
grant execute on function public.mp_reserve_spend(uuid,numeric,text),public.mp_settle_spend(uuid,numeric) to service_role;


-- ===== migrations/013_revenue_target_autostop.sql =====
-- The project figure is the money to MAKE. Campaigns stop when recorded sales reach it.
alter table public.mp_projects rename column budget to revenue_target;
alter table public.mp_projects add column reached_at timestamptz;
create table public.mp_sales (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.mp_projects(id) on delete cascade,
  amount numeric(14,2) not null check (amount>0),
  created_at timestamptz not null default now()
);
create index on public.mp_sales(project_id);
alter table public.mp_sales enable row level security;
create policy read on public.mp_sales for select using (exists(select 1 from mp_projects p where p.id=project_id));
create policy add on public.mp_sales for insert with check (exists(select 1 from mp_projects p where p.id=project_id and mp_role(p.workspace_id) in ('owner','admin')));
revoke all on public.mp_sales from anon,authenticated;
grant select, insert (project_id,amount) on public.mp_sales to authenticated;

create function public.mp_check_target() returns trigger language plpgsql security definer set search_path=public as $$
declare p mp_projects;
begin
  select * into p from mp_projects where id=new.project_id for update;
  if p.revenue_target>0 and (select sum(amount) from mp_sales where project_id=p.id)>=p.revenue_target then
    update mp_projects set reached_at=coalesce(reached_at,now()) where id=p.id;
    update mp_campaigns set status='completed' where project_id=p.id and status in ('approved','active','paused');
  end if;
  return new;
end $$;
create trigger mp_target after insert on public.mp_sales for each row execute function public.mp_check_target();

create function public.mp_block_reached() returns trigger language plpgsql security definer set search_path=public as $$
declare r timestamptz;
begin
  select reached_at into r from mp_projects where id=new.project_id for share;
  if new.status='active' and r is not null then raise exception 'sales target already reached'; end if;
  return new;
end $$;
create trigger mp_reached before update of status on public.mp_campaigns for each row execute function public.mp_block_reached();

create or replace function public.mp_reserve_spend(p_campaign uuid,p_amount numeric,p_key text) returns uuid language plpgsql security definer set search_path=public as $$
declare c mp_campaigns; p mp_projects; s mp_spend; tz text; day0 timestamptz; week0 timestamptz; new_id uuid;
begin
  if p_amount is null or p_amount<=0 then raise exception 'invalid amount'; end if;
  select * into c from mp_campaigns where id=p_campaign;
  select * into p from mp_projects where id=c.project_id for update;
  select * into c from mp_campaigns where id=p_campaign for update;
  if c.status is distinct from 'active' then raise exception 'campaign not active'; end if;
  select * into s from mp_spend where campaign_id=c.id and idempotency_key=p_key;
  if s.id is not null then
    if s.status='reserved' and s.amount=p_amount then return s.id; end if;
    raise exception 'idempotency key already used';
  end if;
  select timezone into tz from workspaces where id=c.workspace_id;
  day0:=date_trunc('day',now() at time zone tz) at time zone tz;
  week0:=date_trunc('week',now() at time zone tz) at time zone tz;
  if (select coalesce(sum(amount),0)+p_amount>c.total_limit
        or coalesce(sum(amount) filter (where created_at>=day0),0)+p_amount>c.daily_limit
        or coalesce(sum(amount) filter (where created_at>=week0),0)+p_amount>c.weekly_limit
      from mp_spend where campaign_id=c.id and status<>'released')
  then raise exception 'budget limit exceeded'; end if;
  insert into mp_spend(campaign_id,idempotency_key,amount) values(c.id,p_key,p_amount) returning id into new_id;
  return new_id;
end $$;


notify pgrst, 'reload schema';
commit;
notify pgrst, 'reload schema';
