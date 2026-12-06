-- Public-facing decorative assets; only academy administrators may upload or publish.
begin;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('ggp-academy-visual','ggp-academy-visual',true,5242880,array['image/webp'])
on conflict(id) do nothing;
create policy ggp_visual_upload on storage.objects for insert to authenticated
with check(bucket_id='ggp-academy-visual' and public.ggp_academy_is_admin() and name ~ '^welcome/[a-f0-9-]{36}\.webp$');
create table public.ggp_academy_visual_images(
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.workspaces(id),
 slot text not null check(slot='welcome'),
 storage_path text check(storage_path is null or storage_path ~ '^welcome/[a-f0-9-]{36}\.webp$'),
 created_at timestamptz not null default now(),
 created_by uuid not null default auth.uid() references auth.users(id),
 starts_at timestamptz not null default now(),
 ends_at timestamptz,
 check(ends_at is null or ends_at>starts_at)
);
alter table public.ggp_academy_visual_images enable row level security;
revoke all on public.ggp_academy_visual_images from anon,authenticated;
grant select,insert on public.ggp_academy_visual_images to authenticated;
create policy ggp_visual_read on public.ggp_academy_visual_images for select to authenticated
using(workspace_id='b4d3f140-3f81-4a75-a5ac-263333a58730'::uuid and (public.ggp_academy_is_admin(workspace_id) or (starts_at<=now() and (ends_at is null or ends_at>now()))));
create policy ggp_visual_publish on public.ggp_academy_visual_images for insert to authenticated
with check(public.ggp_academy_is_admin(workspace_id) and created_by=auth.uid() and (storage_path is null or exists(select 1 from storage.objects where bucket_id='ggp-academy-visual' and name=storage_path)));
-- Permit admins to verify their uploaded object; no update or delete permission.
create policy ggp_visual_admin_list on storage.objects for select to authenticated
using(bucket_id='ggp-academy-visual' and public.ggp_academy_is_admin());
create index ggp_visual_lookup on public.ggp_academy_visual_images(workspace_id,slot,created_at desc);
commit;
