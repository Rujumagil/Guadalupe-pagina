-- Apply only to Compás One after review. No email is sent by this migration.
create table if not exists public.ggp_mail_outbox (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.workspaces(id) check (workspace_id = 'b4d3f140-3f81-4a75-a5ac-263333a58730'::uuid),
 event_type text not null check (event_type in ('academy_welcome','faro_welcome','legado_welcome','coaching_welcome','book_acquired','learning_reminder','course_completed','ixchel_invite')),
 event_key text not null check (length(event_key) between 1 and 200),
 recipient_user_id uuid not null references auth.users(id) on delete cascade,
 status text not null default 'pending' check(status in ('pending','processing','accepted','delivered','failed','bounced','suppressed')),
 provider_message_id text unique,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(workspace_id,event_key)
);
alter table public.ggp_mail_outbox enable row level security;
revoke all on public.ggp_mail_outbox from public, anon, authenticated;
grant select (id,workspace_id,event_type,status,created_at,updated_at) on public.ggp_mail_outbox to authenticated;
grant select,insert,update,delete on public.ggp_mail_outbox to service_role;
create policy ggp_mail_owner_read on public.ggp_mail_outbox for select to authenticated using (
 exists(select 1 from public.workspace_members m where m.workspace_id=ggp_mail_outbox.workspace_id and m.user_id=(select auth.uid()) and m.status='active' and m.role in ('owner','admin'))
);
-- Backend only: verify enrollment, consent and event provenance before inserting.
-- Use event_key as deterministic deduplication key, and atomic claiming plus provider idempotency before dispatch.
