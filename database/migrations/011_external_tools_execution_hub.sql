-- MarketPilot External Tools & Execution Hub
create extension if not exists pgcrypto;

create table if not exists public.mp_external_tools (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 100),
  provider_type text not null default 'http_api' check (provider_type in ('http_api','webhook')),
  description text not null default '',
  capabilities text[] not null default '{}',
  submit_url text not null,
  status_url_template text,
  auth_header text not null default 'Authorization',
  auth_prefix text not null default 'Bearer ',
  callback_enabled boolean not null default false,
  enabled boolean not null default true,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(workspace_id,id)
);
create index if not exists mp_external_tools_workspace on public.mp_external_tools(workspace_id,enabled,created_at desc);

create table if not exists public.mp_external_tasks (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  tool_id uuid not null,
  customer_id text,
  project_name text not null,
  task_type text not null,
  instructions text not null,
  input_files jsonb not null default '[]'::jsonb,
  payload jsonb not null default '{}'::jsonb,
  status text not null default 'queued' check (status in ('queued','dispatching','running','revision_requested','completed','failed','approved','delivered','cancelled')),
  external_job_id text,
  external_status_url text,
  result jsonb not null default '{}'::jsonb,
  error_message text,
  revision_notes text,
  requested_by uuid,
  approved_by uuid,
  approved_at timestamptz,
  delivered_by uuid,
  delivered_at timestamptz,
  delivery_note text,
  delivery_url text,
  delivery_token_hash text,
  delivery_expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint mp_external_tasks_tool_fk foreign key(workspace_id,tool_id) references public.mp_external_tools(workspace_id,id) on delete restrict
);
create index if not exists mp_external_tasks_workspace on public.mp_external_tasks(workspace_id,created_at desc);
create index if not exists mp_external_tasks_queue on public.mp_external_tasks(status,created_at) where status in ('queued','revision_requested','running');

create table if not exists public.mp_external_deliverables (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  task_id uuid not null references public.mp_external_tasks(id) on delete cascade,
  name text not null,
  file_url text,
  mime_type text,
  file_size bigint,
  preview_url text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists mp_external_deliverables_task on public.mp_external_deliverables(workspace_id,task_id,created_at desc);

create table if not exists public.mp_external_task_events (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  task_id uuid not null references public.mp_external_tasks(id) on delete cascade,
  event_type text not null,
  message text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists mp_external_task_events_task on public.mp_external_task_events(workspace_id,task_id,created_at desc);

alter table public.mp_external_tools enable row level security;
alter table public.mp_external_tasks enable row level security;
alter table public.mp_external_deliverables enable row level security;
alter table public.mp_external_task_events enable row level security;

drop policy if exists mp_external_tools_workspace_access on public.mp_external_tools;
drop policy if exists mp_external_tools_read on public.mp_external_tools;
drop policy if exists mp_external_tools_admin_write on public.mp_external_tools;
create policy mp_external_tools_read on public.mp_external_tools for select to authenticated using (exists(select 1 from public.workspace_members m where m.workspace_id=mp_external_tools.workspace_id and m.user_id=auth.uid()));
create policy mp_external_tools_admin_write on public.mp_external_tools for all to authenticated using (exists(select 1 from public.workspace_members m where m.workspace_id=mp_external_tools.workspace_id and m.user_id=auth.uid() and m.role in ('owner','admin'))) with check (exists(select 1 from public.workspace_members m where m.workspace_id=mp_external_tools.workspace_id and m.user_id=auth.uid() and m.role in ('owner','admin')));

drop policy if exists mp_external_tasks_workspace_access on public.mp_external_tasks;
drop policy if exists mp_external_tasks_read on public.mp_external_tasks;
drop policy if exists mp_external_tasks_member_write on public.mp_external_tasks;
create policy mp_external_tasks_read on public.mp_external_tasks for select to authenticated using (exists(select 1 from public.workspace_members m where m.workspace_id=mp_external_tasks.workspace_id and m.user_id=auth.uid()));
create policy mp_external_tasks_member_write on public.mp_external_tasks for all to authenticated using (exists(select 1 from public.workspace_members m where m.workspace_id=mp_external_tasks.workspace_id and m.user_id=auth.uid() and m.role <> 'analyst')) with check (exists(select 1 from public.workspace_members m where m.workspace_id=mp_external_tasks.workspace_id and m.user_id=auth.uid() and m.role <> 'analyst'));

drop policy if exists mp_external_deliverables_workspace_access on public.mp_external_deliverables;
drop policy if exists mp_external_deliverables_read on public.mp_external_deliverables;
create policy mp_external_deliverables_read on public.mp_external_deliverables for select to authenticated using (exists(select 1 from public.workspace_members m where m.workspace_id=mp_external_deliverables.workspace_id and m.user_id=auth.uid()));

drop policy if exists mp_external_task_events_workspace_access on public.mp_external_task_events;
drop policy if exists mp_external_task_events_read on public.mp_external_task_events;
create policy mp_external_task_events_read on public.mp_external_task_events for select to authenticated using (exists(select 1 from public.workspace_members m where m.workspace_id=mp_external_task_events.workspace_id and m.user_id=auth.uid()));

grant select,insert,update,delete on public.mp_external_tools,public.mp_external_tasks,public.mp_external_deliverables,public.mp_external_task_events to authenticated;
grant all on public.mp_external_tools,public.mp_external_tasks,public.mp_external_deliverables,public.mp_external_task_events to service_role;

create or replace function public.claim_external_tool_task(p_worker_id text)
returns setof public.mp_external_tasks language plpgsql security definer set search_path=public as $$
declare picked public.mp_external_tasks;
begin
 select * into picked from public.mp_external_tasks
 where status in ('queued','revision_requested')
    or (status='dispatching' and updated_at < now() - interval '2 minutes')
 order by created_at limit 1 for update skip locked;
 if not found then return; end if;
 update public.mp_external_tasks set status='dispatching',updated_at=now() where id=picked.id returning * into picked;
 return next picked;
end $$;
revoke all on function public.claim_external_tool_task(text) from public,anon,authenticated;
grant execute on function public.claim_external_tool_task(text) to service_role;

comment on table public.mp_external_tools is 'Workspace-owned external service connectors. Secrets are kept in mp_integration_secrets, never here.';
comment on table public.mp_external_tasks is 'Track external execution from submission through review, approval and customer delivery.';
