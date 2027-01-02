-- M2-1 extends the tracks table from 002_learning_content; it does not create
-- a second table. Ownership uses the existing created_by member foreign key.
alter table public.tracks
  add column if not exists created_by uuid references public.members(id) on delete set null;

create index if not exists tracks_created_by_idx on public.tracks (created_by);

-- Replace the broad legacy mentor policy with creator- and domain-scoped rules.
drop policy if exists tracks_select on public.tracks;
drop policy if exists tracks_insert on public.tracks;
drop policy if exists tracks_update on public.tracks;

create policy tracks_select on public.tracks
  for select to authenticated
  using (
    app.is_active_member()
    and (
      app.is_admin()
      or status = 'published'
      or (created_by = auth.uid() and app.is_mentor_of(domain_id))
    )
  );

create policy tracks_insert on public.tracks
  for insert to authenticated
  with check (
    app.is_active_member()
    and status = 'draft'
    and created_by = auth.uid()
    and (app.is_admin() or app.is_mentor_of(domain_id))
  );

create policy tracks_update on public.tracks
  for update to authenticated
  using (
    app.is_active_member()
    and status = 'draft'
    and (app.is_admin() or (created_by = auth.uid() and app.is_mentor_of(domain_id)))
  )
  with check (
    app.is_active_member()
    and status = 'draft'
    and (
      app.is_admin()
      or (created_by = auth.uid() and app.is_mentor_of(domain_id))
    )
  );

-- US-301 allows admins to work across all domains. app.is_admin() is the
-- existing active-admin check; the API applies the same exception.
