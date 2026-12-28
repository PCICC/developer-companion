-- Ensure the github_url column exists and keep the check aligned with SaveProfileSchema,
-- which accepts GitHub profile URLs with or without the www subdomain.
alter table public.members
  add column if not exists github_url text;

alter table public.members
  drop constraint if exists github_url_check;

alter table public.members
  add constraint github_url_check
  check (
    github_url is null
    or github_url ~* '^https?://(www\.)?github\.com/[a-zA-Z0-9_-]+'
  );
