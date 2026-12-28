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
