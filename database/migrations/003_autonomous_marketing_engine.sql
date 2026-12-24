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
