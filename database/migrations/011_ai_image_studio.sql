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
