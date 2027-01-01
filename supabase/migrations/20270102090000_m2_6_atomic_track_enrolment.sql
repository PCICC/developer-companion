-- Serialize each member's enrolment decisions so concurrent requests cannot
-- pass the two-active-track check at the same time.
create or replace function public.enrol_track(p_member_id uuid, p_track_id uuid)
returns public.enrollments
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_enrollment public.enrollments%rowtype;
  v_existing_id uuid;
  v_existing_status public.enrollment_status;
  v_active_count integer;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_member_id::text, 0));

  if not exists (
    select 1 from public.members m
    where m.id = p_member_id and m.status = 'active'
  ) then
    raise exception using errcode = 'P0001', message = 'inactive_member';
  end if;

  if not exists (
    select 1 from public.tracks t
    where t.id = p_track_id and t.status = 'published'
  ) then
    raise exception using errcode = 'P0002', message = 'track_not_found';
  end if;

  select e.id, e.status
    into v_existing_id, v_existing_status
    from public.enrollments e
   where e.member_id = p_member_id and e.track_id = p_track_id
   for update;

  if v_existing_status = 'active' then
    raise exception using errcode = 'P0001', message = 'already_enrolled';
  end if;
  if v_existing_status = 'completed' then
    raise exception using errcode = 'P0001', message = 'already_completed';
  end if;

  select count(*)::integer
    into v_active_count
    from public.enrollments e
   where e.member_id = p_member_id and e.status = 'active';

  if v_active_count >= 2 then
    raise exception using errcode = 'P0001', message = 'max_active_tracks_reached';
  end if;

  if v_existing_id is not null then
    update public.enrollments e
       set status = 'active', enrolled_at = now(), completed_at = null
     where e.id = v_existing_id
     returning e.* into v_enrollment;
  else
    insert into public.enrollments (member_id, track_id, status)
    values (p_member_id, p_track_id, 'active')
    returning * into v_enrollment;
  end if;

  return v_enrollment;
end;
$$;

revoke all on function public.enrol_track(uuid, uuid) from public, anon, authenticated;
grant execute on function public.enrol_track(uuid, uuid) to service_role;
