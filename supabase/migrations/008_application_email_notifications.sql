-- Track approval and rejection email notifications.
create table public.application_email_notifications (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null
    references public.applications(id) on delete cascade,
  status application_status not null,
  sending_started_at timestamptz,
  sent_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  unique (application_id, status)
);

alter table public.application_email_notifications enable row level security;

revoke all on table public.application_email_notifications
  from public, anon, authenticated;

grant all on table public.application_email_notifications
  to service_role;
