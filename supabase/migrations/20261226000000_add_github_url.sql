-- Add github_url column to members table.
-- RLS policies on 'members' already exist and use 'id' for ownership or 'status' for visibility.
-- Adding a column does not affect existing RLS policies unless they are specifically restrictive on column lists (which Supabase policies are not by default).

alter table members
  add column github_url text;

-- Optional: Add a check constraint for github.com URLs if desired, 
-- but we will primarily handle this in the application layer/Zod schema.
alter table members
  add constraint github_url_check 
  check (github_url is null or github_url ~* '^https?://github\.com/.*$');
