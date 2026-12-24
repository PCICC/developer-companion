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

Migration `009_mentor_tracks.sql` extends the existing `tracks` table from
`002_learning_content.sql`; it does not create a duplicate. The feature uses
`id` (UUID primary key), `domain_id` (FK to `domains`), `created_by` (FK to
`members`), `title`, `summary`, `difficulty`, `status`, `created_at`, and
`updated_at`. Existing compatibility columns `slug`, `estimated_weeks`, and
`published_at` remain. `difficulty` is the existing enum (`beginner`,
`intermediate`, `advanced`); `status` uses the existing `content_status` enum
(`draft`, `published`, `archived`). The existing `tracks_touch` trigger updates
`updated_at`.

| Caller                               | SELECT                                                 | INSERT                                         | UPDATE                                              |
| ------------------------------------ | ------------------------------------------------------ | ---------------------------------------------- | --------------------------------------------------- |
| Active member                        | Published tracks only                                  | Denied                                         | Denied                                              |
| Active mentor                        | Published tracks and own tracks in domains they mentor | Own tracks in a domain they mentor, draft only | Own draft tracks in domains they mentor; draft only |
| Active admin                         | All tracks                                             | Any domain, draft only                         | Any domain, draft only                              |
| Anonymous, inactive, or other caller | Denied                                                 | Denied                                         | Denied                                              |

RLS is enabled on `tracks`; no delete policy is defined. The API independently
checks the caller's role and requested domain and always writes `status = draft`.
Admins may work across domains per US-301. Browser reads use the caller's JWT
directly against Supabase, so mentor drafts remain visible only to their creator.

## Local workflow

```bash
supabase start      # bring up the local stack (Postgres on port 54322)
supabase db reset   # drop, recreate, and re-apply every migration + seed
```

A clean `supabase db reset` must apply all migrations with no errors before any
change is committed.
