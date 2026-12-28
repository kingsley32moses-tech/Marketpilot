-- The project figure is the money to MAKE. Campaigns stop when recorded sales reach it.
begin;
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

commit;
