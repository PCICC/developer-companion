-- M2-1: mentor-owned tracks.
-- The original tracks table is defined in 002_learning_content.sql. Keep its
-- existing columns (including slug and content_status) for compatibility.

alter table tracks
  add column mentor_id uuid references members(id) on delete set null;

update tracks
   set mentor_id = created_by
 where mentor_id is null
   and created_by is not null;

create index tracks_mentor_idx on tracks (mentor_id, created_at desc);

drop policy tracks_select on tracks;

create policy tracks_select_published on tracks
  for select using (
    app.is_active_member()
    and status = 'published'
  );

create policy tracks_select_owned on tracks
  for select using (
    app.is_active_member()
    and mentor_id = auth.uid()
    and app.is_mentor_of(domain_id)
  );

create policy tracks_select_admin on tracks
  for select using (app.is_admin());

create policy tracks_insert_mentor on tracks
  for insert with check (
    app.is_active_member()
    and mentor_id = auth.uid()
    and app.is_mentor_of(domain_id)
    and status = 'draft'
  );

create policy tracks_update_mentor on tracks
  for update
  using (
    app.is_active_member()
    and mentor_id = auth.uid()
    and app.is_mentor_of(domain_id)
    and status = 'draft'
  )
  with check (
    app.is_active_member()
    and mentor_id = auth.uid()
    and app.is_mentor_of(domain_id)
    and status = 'draft'
  );
