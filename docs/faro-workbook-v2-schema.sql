create table public.ggp_faro_workbook_v2 (
 student_id uuid not null references auth.users(id) on delete cascade,
 chapter smallint not null check (chapter between 1 and 12),
 response jsonb not null default '{}'::jsonb check (jsonb_typeof(response)='object' and octet_length(response::text)<=100000),
 status text not null default 'draft' check(status in ('draft','completed')),
 updated_at timestamptz not null default now(),
 primary key(student_id,chapter)
);
alter table public.ggp_faro_workbook_v2 enable row level security;
revoke all on public.ggp_faro_workbook_v2 from public,anon,authenticated;
grant select,insert,update on public.ggp_faro_workbook_v2 to authenticated;
create policy faro_v2_read on public.ggp_faro_workbook_v2 for select to authenticated using (student_id = (select auth.uid()) and exists (select 1 from public.ggp_academy_enrollments e where e.student_id = (select auth.uid()) and e.course_id = 'd65ab407-60dd-48ec-a372-8f953a7a5181'::uuid and e.workspace_id = 'b4d3f140-3f81-4a75-a5ac-263333a58730'::uuid and e.status in ('active','completed') and (e.expires_at is null or e.expires_at > now())));
create policy faro_v2_insert on public.ggp_faro_workbook_v2 for insert to authenticated with check (student_id = (select auth.uid()) and exists (select 1 from public.ggp_academy_enrollments e where e.student_id = (select auth.uid()) and e.course_id = 'd65ab407-60dd-48ec-a372-8f953a7a5181'::uuid and e.workspace_id = 'b4d3f140-3f81-4a75-a5ac-263333a58730'::uuid and e.status in ('active','completed') and (e.expires_at is null or e.expires_at > now())));
create policy faro_v2_update on public.ggp_faro_workbook_v2 for update to authenticated using (student_id = (select auth.uid()) and exists (select 1 from public.ggp_academy_enrollments e where e.student_id = (select auth.uid()) and e.course_id = 'd65ab407-60dd-48ec-a372-8f953a7a5181'::uuid and e.workspace_id = 'b4d3f140-3f81-4a75-a5ac-263333a58730'::uuid and e.status in ('active','completed') and (e.expires_at is null or e.expires_at > now()))) with check (student_id = (select auth.uid()) and exists (select 1 from public.ggp_academy_enrollments e where e.student_id = (select auth.uid()) and e.course_id = 'd65ab407-60dd-48ec-a372-8f953a7a5181'::uuid and e.workspace_id = 'b4d3f140-3f81-4a75-a5ac-263333a58730'::uuid and e.status in ('active','completed') and (e.expires_at is null or e.expires_at > now())));