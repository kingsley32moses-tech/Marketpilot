begin;

-- ===== supabase.sql =====
-- Run this in Supabase Dashboard > SQL Editor.
-- Stores one JSON workspace per authenticated user; RLS ensures users cannot read or change another user's data.
create table if not exists public.workspace_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  constraint workspace_payload_object check (jsonb_typeof(payload) = 'object')
);

alter table public.workspace_state enable row level security;
revoke all on table public.workspace_state from anon;
grant select, insert, update, delete on table public.workspace_state to authenticated;

drop policy if exists "Users can read their own workspace" on public.workspace_state;
create policy "Users can read their own workspace"
  on public.workspace_state for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can create their own workspace" on public.workspace_state;
create policy "Users can create their own workspace"
  on public.workspace_state for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own workspace" on public.workspace_state;
create policy "Users can update their own workspace"
  on public.workspace_state for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own workspace" on public.workspace_state;
create policy "Users can delete their own workspace"
  on public.workspace_state for delete to authenticated
  using (auth.uid() = user_id);

create index if not exists workspace_state_updated_at_idx
  on public.workspace_state (updated_at desc);


-- ===== migrations/002_team_workspaces.sql =====
-- MarketPilot multi-tenant workspaces, invitations and subscription readiness.
-- Backward-compatible: preserves legacy workspace_state rows and copies their payloads.
create extension if not exists pgcrypto;

create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  owner_id uuid not null references auth.users(id) on delete restrict,
  default_currency char(3) not null default 'MWK',
  timezone text not null default 'Africa/Blantyre',
  created_at timestamptz not null default now()
);

alter table public.workspaces add column if not exists owner_id uuid references auth.users(id) on delete restrict;
alter table public.workspaces add column if not exists legacy_source_user_id uuid unique references auth.users(id) on delete set null;

create table if not exists public.workspace_members (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner','admin','member','analyst','operator')),
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);
alter table public.workspace_members drop constraint if exists workspace_members_role_check;
alter table public.workspace_members add constraint workspace_members_role_check check (role in ('owner','admin','member','analyst','operator'));
do $$ begin
  if not exists (select 1 from pg_constraint where conname='workspace_members_user_id_fkey' and conrelid='public.workspace_members'::regclass) then
    alter table public.workspace_members add constraint workspace_members_user_id_fkey foreign key(user_id) references auth.users(id) on delete cascade not valid;
  end if;
end $$;
update public.workspaces w set owner_id=m.user_id from public.workspace_members m where m.workspace_id=w.id and m.role='owner' and w.owner_id is null;
create index if not exists workspace_members_user_idx on public.workspace_members(user_id);

create table if not exists public.workspace_documents (
  workspace_id uuid primary key references public.workspaces(id) on delete cascade,
  payload jsonb not null default '{}'::jsonb check (jsonb_typeof(payload) = 'object'),
  version integer not null default 1,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

alter table public.workspace_documents add column if not exists version integer not null default 1;

create table if not exists public.workspace_invitations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  email text not null,
  role text not null check (role in ('admin','member','analyst')),
  token_hash text not null unique,
  invited_by uuid not null references auth.users(id) on delete cascade,
  expires_at timestamptz not null default (now() + interval '7 days'),
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists workspace_invitations_workspace_idx on public.workspace_invitations(workspace_id,created_at desc);

create table if not exists public.workspace_subscriptions (
  workspace_id uuid primary key references public.workspaces(id) on delete cascade,
  plan text not null default 'free' check (plan in ('free','professional','business')),
  status text not null default 'active' check (status in ('trialing','active','past_due','canceled','incomplete')),
  billing_provider text,
  provider_customer_id text,
  provider_subscription_id text,
  current_period_start timestamptz,
  current_period_end timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Preserve legacy per-user data in the new shared workspace document store.
do $$
declare r record; new_workspace_id uuid;
begin
  if to_regclass('public.workspace_state') is not null then
    for r in execute 'select user_id, payload from public.workspace_state' loop
      -- Always migrate the legacy private payload into a dedicated personal workspace.
      -- Never copy a per-user payload into an existing shared team workspace.
      select id into new_workspace_id from public.workspaces where legacy_source_user_id=r.user_id;
      if new_workspace_id is null then
        insert into public.workspaces(name, owner_id, legacy_source_user_id)
          values ('My workspace', r.user_id, r.user_id) returning id into new_workspace_id;
        insert into public.workspace_members(workspace_id,user_id,role)
          values(new_workspace_id,r.user_id,'owner') on conflict do nothing;
      end if;
      insert into public.workspace_documents(workspace_id,payload,updated_by)
        values(new_workspace_id,coalesce(r.payload,'{}'::jsonb),r.user_id) on conflict(workspace_id) do nothing;
      insert into public.workspace_subscriptions(workspace_id,plan,status)
        values(new_workspace_id,'free','active') on conflict do nothing;
      new_workspace_id := null;
    end loop;
  end if;
end $$;

insert into public.workspace_subscriptions(workspace_id,plan,status)
select id,'free','active' from public.workspaces on conflict(workspace_id) do nothing;

create or replace function public.is_workspace_member(p_workspace_id uuid)
returns boolean language sql stable security definer set search_path=public,auth as $$
  select exists(select 1 from public.workspace_members m where m.workspace_id=p_workspace_id and m.user_id=auth.uid());
$$;
create or replace function public.has_workspace_role(p_workspace_id uuid,p_roles text[])
returns boolean language sql stable security definer set search_path=public,auth as $$
  select exists(select 1 from public.workspace_members m where m.workspace_id=p_workspace_id and m.user_id=auth.uid() and m.role=any(p_roles));
$$;
revoke all on function public.is_workspace_member(uuid) from public;
revoke all on function public.has_workspace_role(uuid,text[]) from public;
grant execute on function public.is_workspace_member(uuid) to authenticated;
grant execute on function public.has_workspace_role(uuid,text[]) to authenticated;

alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.workspace_documents enable row level security;
alter table public.workspace_invitations enable row level security;
alter table public.workspace_subscriptions enable row level security;

-- Members can read workspace metadata and membership. Only owner/admin can change team membership.
drop policy if exists workspace_member_read on public.workspace_members;
create policy workspace_member_read on public.workspace_members for select to authenticated
using (public.is_workspace_member(workspace_members.workspace_id));
drop policy if exists workspace_read on public.workspaces;
create policy workspace_read on public.workspaces for select to authenticated
using (public.is_workspace_member(workspaces.id));
drop policy if exists workspace_update on public.workspaces;
create policy workspace_update on public.workspaces for update to authenticated
using (public.has_workspace_role(workspaces.id,array['owner','admin']))
with check (public.has_workspace_role(workspaces.id,array['owner','admin']));
drop policy if exists workspace_document_read on public.workspace_documents;
create policy workspace_document_read on public.workspace_documents for select to authenticated
using (public.is_workspace_member(workspace_documents.workspace_id));
drop policy if exists workspace_document_insert on public.workspace_documents;
create policy workspace_document_insert on public.workspace_documents for insert to authenticated
with check (public.has_workspace_role(workspace_documents.workspace_id,array['owner','admin','member','operator']));
drop policy if exists workspace_document_update on public.workspace_documents;
create policy workspace_document_update on public.workspace_documents for update to authenticated
using (public.has_workspace_role(workspace_documents.workspace_id,array['owner','admin','member','operator']))
with check (public.has_workspace_role(workspace_documents.workspace_id,array['owner','admin','member','operator']));
drop policy if exists workspace_invitation_read on public.workspace_invitations;
create policy workspace_invitation_read on public.workspace_invitations for select to authenticated
using (public.has_workspace_role(workspace_invitations.workspace_id,array['owner','admin']));
drop policy if exists workspace_subscription_read on public.workspace_subscriptions;
create policy workspace_subscription_read on public.workspace_subscriptions for select to authenticated
using (public.is_workspace_member(workspace_subscriptions.workspace_id));

-- Remove broad table grants inherited from default privileges, then grant only required operations.
revoke all on public.workspaces, public.workspace_members, public.workspace_documents, public.workspace_invitations, public.workspace_subscriptions from anon;
grant select on public.workspaces to authenticated;
revoke update on public.workspaces from authenticated;
grant update(name,default_currency,timezone) on public.workspaces to authenticated;
grant select on public.workspace_members, public.workspace_invitations, public.workspace_subscriptions to authenticated;
grant select, insert on public.workspace_documents to authenticated;
revoke update on public.workspace_documents from authenticated;

create or replace function public.save_workspace_document(p_workspace_id uuid,p_payload jsonb,p_expected_version integer)
returns integer language plpgsql security definer set search_path=public,auth as $$
declare next_version integer;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if jsonb_typeof(p_payload) is distinct from 'object' then raise exception 'Workspace payload must be a JSON object'; end if;
  if not public.has_workspace_role(p_workspace_id,array['owner','admin','member','operator']) then raise exception 'You do not have permission to edit this workspace'; end if;
  update public.workspace_documents set payload=p_payload,version=version+1,updated_by=auth.uid(),updated_at=now()
    where workspace_id=p_workspace_id and version=p_expected_version returning version into next_version;
  if next_version is null then raise exception 'This workspace changed in another session. Reload the workspace before saving again.'; end if;
  return next_version;
end $$;

create or replace function public.ensure_personal_workspace(p_workspace_name text default null)
returns uuid language plpgsql security definer set search_path=public,auth as $$
declare uid uuid := auth.uid(); wid uuid;
begin
  if uid is null then raise exception 'Authentication required'; end if;
  select id into wid from public.workspaces where legacy_source_user_id=uid;
  if wid is null then select m.workspace_id into wid from public.workspace_members m join public.workspaces w on w.id=m.workspace_id where m.user_id=uid and w.owner_id=uid order by w.created_at limit 1; end if;
  if wid is null then select workspace_id into wid from public.workspace_members where user_id=uid order by created_at limit 1; end if;
  if wid is not null then return wid; end if;
  insert into public.workspaces(name,owner_id) values (coalesce(nullif(trim(p_workspace_name),''),'My workspace'),uid) returning id into wid;
  insert into public.workspace_members(workspace_id,user_id,role) values(wid,uid,'owner');
  insert into public.workspace_documents(workspace_id,payload,updated_by)
    select wid, coalesce(payload,'{}'::jsonb), uid from public.workspace_state where user_id=uid
    on conflict(workspace_id) do nothing;
  if not exists(select 1 from public.workspace_documents where workspace_id=wid) then
    insert into public.workspace_documents(workspace_id,payload,updated_by) values(wid,'{}'::jsonb,uid);
  end if;
  insert into public.workspace_subscriptions(workspace_id,plan,status) values(wid,'free','active') on conflict do nothing;
  return wid;
end $$;

create or replace function public.create_workspace(p_name text)
returns uuid language plpgsql security definer set search_path=public,auth as $$
declare uid uuid := auth.uid(); wid uuid;
begin
  if uid is null then raise exception 'Authentication required'; end if;
  if nullif(trim(p_name),'') is null then raise exception 'Workspace name is required'; end if;
  insert into public.workspaces(name,owner_id) values(trim(p_name),uid) returning id into wid;
  insert into public.workspace_members(workspace_id,user_id,role) values(wid,uid,'owner');
  insert into public.workspace_documents(workspace_id,payload,updated_by) values(wid,'{}'::jsonb,uid);
  insert into public.workspace_subscriptions(workspace_id,plan,status) values(wid,'free','active');
  return wid;
end $$;

create or replace function public.create_workspace_invitation(p_workspace_id uuid,p_email text,p_role text default 'member')
returns text language plpgsql security definer set search_path=public,auth,extensions as $$
declare uid uuid := auth.uid(); token text; normalized_email text;
begin
  if uid is null then raise exception 'Authentication required'; end if;
  if p_role not in ('admin','member','analyst') then raise exception 'Invalid invitation role'; end if;
  normalized_email := lower(trim(p_email));
  if normalized_email is null or normalized_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then raise exception 'Enter a valid email address'; end if;
  if not exists(select 1 from public.workspace_members where workspace_id=p_workspace_id and user_id=uid and role in ('owner','admin')) then raise exception 'Only workspace owners and admins can invite members'; end if;
  if exists(select 1 from public.workspace_members m join auth.users u on u.id=m.user_id where m.workspace_id=p_workspace_id and lower(u.email)=normalized_email) then raise exception 'This person is already a workspace member'; end if;
  token := encode(gen_random_bytes(32),'hex');
  insert into public.workspace_invitations(workspace_id,email,role,token_hash,invited_by)
  values(p_workspace_id,normalized_email,p_role,encode(digest(token,'sha256'),'hex'),uid);
  return token;
end $$;

create or replace function public.accept_workspace_invitation(p_token text)
returns uuid language plpgsql security definer set search_path=public,auth,extensions as $$
declare uid uuid := auth.uid(); user_email text; inv public.workspace_invitations%rowtype;
begin
  if uid is null then raise exception 'Authentication required'; end if;
  select lower(email) into user_email from auth.users where id=uid;
  select * into inv from public.workspace_invitations
    where token_hash=encode(digest(p_token,'sha256'),'hex') and accepted_at is null and expires_at>now() for update;
  if not found then raise exception 'Invitation is invalid, expired or already used'; end if;
  if user_email is distinct from lower(inv.email) then raise exception 'Sign in using the email address this invitation was sent to'; end if;
  insert into public.workspace_members(workspace_id,user_id,role) values(inv.workspace_id,uid,inv.role)
  on conflict(workspace_id,user_id) do nothing;
  update public.workspace_invitations set accepted_at=now() where id=inv.id;
  return inv.workspace_id;
end $$;

create or replace function public.list_workspace_members(p_workspace_id uuid)
returns table(user_id uuid,email text,role text,created_at timestamptz)
language sql security definer set search_path=public,auth as $$
  select m.user_id,u.email,m.role,m.created_at from public.workspace_members m join auth.users u on u.id=m.user_id
  where m.workspace_id=p_workspace_id and exists(select 1 from public.workspace_members self where self.workspace_id=p_workspace_id and self.user_id=auth.uid())
  order by case m.role when 'owner' then 0 when 'admin' then 1 else 2 end,m.created_at;
$$;

revoke all on function public.save_workspace_document(uuid,jsonb,integer) from public;
revoke all on function public.ensure_personal_workspace(text) from public;
revoke all on function public.create_workspace(text) from public;
revoke all on function public.create_workspace_invitation(uuid,text,text) from public;
revoke all on function public.accept_workspace_invitation(text) from public;
revoke all on function public.list_workspace_members(uuid) from public;
grant execute on function public.save_workspace_document(uuid,jsonb,integer) to authenticated;
grant execute on function public.ensure_personal_workspace(text) to authenticated;
grant execute on function public.create_workspace(text) to authenticated;
grant execute on function public.create_workspace_invitation(uuid,text,text) to authenticated;
grant execute on function public.accept_workspace_invitation(text) to authenticated;
grant execute on function public.list_workspace_members(uuid) to authenticated;

commit;
notify pgrst, 'reload schema';
