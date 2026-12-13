-- Official PCIC membership roster
create table pcic_roster (
  id text primary key,
  full_name text not null,
  email text not null,
  created_at timestamptz not null default now()
);

create unique index pcic_roster_email_unique
  on pcic_roster (lower(trim(email)));

create index pcic_roster_name_idx
  on pcic_roster (lower(trim(full_name)));

alter table pcic_roster enable row level security;
revoke all on table public.pcic_roster from anon, authenticated;
grant all on table public.pcic_roster to service_role;
