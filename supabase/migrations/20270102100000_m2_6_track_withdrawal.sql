-- Withdraw an active track under the same per-member lock as enrolment.
create or replace function public.withdraw_track(p_member_id uuid, p_track_id uuid)
returns public.enrollments
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  v_enrollment public.enrollments%rowtype;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_member_id::text, 0));

  if not exists (
    select 1 from public.members m
    where m.id = p_member_id and m.status = 'active'
  ) then
    raise exception using errcode = 'P0001', message = 'inactive_member';
  end if;

  select e.*
    into v_enrollment
    from public.enrollments e
   where e.member_id = p_member_id
     and e.track_id = p_track_id
     and e.status = 'active'
   for update;

  if not found then
    raise exception using errcode = 'P0001', message = 'not_enrolled';
  end if;

  update public.enrollments e
     set status = 'withdrawn', completed_at = null
   where e.id = v_enrollment.id
   returning e.* into v_enrollment;

  return v_enrollment;
end;
$$;

revoke all on function public.withdraw_track(uuid, uuid) from public, anon, authenticated;
grant execute on function public.withdraw_track(uuid, uuid) to service_role;
