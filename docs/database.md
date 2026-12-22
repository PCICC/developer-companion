# Database

## Migrations are the only way to change the schema

Every schema change — tables, columns, indexes, constraints, policies, functions,
triggers, seed-role grants — is a new numbered SQL file in
[`supabase/migrations/`](../supabase/migrations/), applied in order by the Supabase
CLI. To change the schema, add a migration and run `supabase db reset` (or
`supabase db push` against a remote).

**Hand-editing the database is never acceptable.** Do not alter schema through
Supabase Studio, `psql`, the SQL editor, or any other direct connection. Manual
edits are invisible to code review, are not reproducible, do not survive a
`supabase db reset`, and drift from what every other developer and production run.
If a change is not in a migration, it does not exist.

The existing `tracks` table is extended by migration `005_mentor_tracks.sql`.
The feature fields are `id`, `mentor_id`, `domain_id`, `title`, `summary`,
`difficulty`, `status`, `created_at`, and `updated_at`. The original `slug`,
`estimated_weeks`, `created_by`, and `published_at` columns remain for
compatibility. `difficulty` is the existing enum (`beginner`, `intermediate`,
`advanced`); `status` uses the existing `content_status` enum (`draft`,
`published`, `archived`). New API and RLS inserts are drafts only. `mentor_id`
records ownership; new inserts and draft updates are RLS-limited to the owning
mentor and their mentor domain. Active members can read published tracks,
mentors can read their own tracks, and admins follow the existing
`app.is_admin()` pattern. Historical tracks without a `created_by` remain
unowned and are visible only when published or to admins.

## Local workflow

```bash
supabase start      # bring up the local stack (Postgres on port 54322)
supabase db reset   # drop, recreate, and re-apply every migration + seed
```

A clean `supabase db reset` must apply all migrations with no errors before any
change is committed.
