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
