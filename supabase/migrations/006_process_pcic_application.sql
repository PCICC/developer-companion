
-- Process a verified PCIC applicant against the official roster.
-- The application decision and member status update happen together.

create or replace function public.process_pcic_application(
  p_member_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_member record;
  v_email_match boolean;
  v_name_matches integer;
  v_application_id uuid;
  v_status application_status;
  v_reason text;
begin
  -- Lock the member row to prevent duplicate processing.
  select id, email, full_name, status
    into v_member
    from public.members
   where id = p_member_id
   for update;

  if not found then
    raise exception 'Member not found';
  end if;

  -- Return the existing decision if already processed.
  select id, status, decision_reason
    into v_application_id, v_status, v_reason
    from public.applications
   where member_id = p_member_id
   order by created_at desc
   limit 1;

  if found then
    return jsonb_build_object(
      'application_id', v_application_id,
      'status', v_status,
      'reason', v_reason
    );
  end if;

  -- First check for an exact email match (case-insensitive).
  select exists (
    select 1
      from public.pcic_roster
     where lower(trim(email)) = lower(trim(v_member.email))
  )
  into v_email_match;

  if v_email_match then
    v_status := 'approved';
    v_reason := 'Matched PCIC roster by email.';

  else
    -- If email does not match, check the full name.
    select count(*)
      into v_name_matches
      from public.pcic_roster
     where lower(trim(full_name)) = lower(trim(v_member.full_name));

    if v_name_matches = 1 then
      v_status := 'approved';
      v_reason := 'Matched PCIC roster by full name.';

    elsif v_name_matches > 1 then
      v_status := 'pending';
      v_reason := 'Multiple PCIC roster members have this full name. Admin review required.';

    else
      v_status := 'rejected';
      v_reason := 'You are not a PCIC member.';
    end if;
  end if;

  -- Save the application decision.
  insert into public.applications (
    member_id,
    status,
    decided_at,
    decision_reason
  )
  values (
    p_member_id,
    v_status,
    case when v_status = 'pending' then null else now() end,
    v_reason
  )
  returning id into v_application_id;

  -- Activate only automatically approved members.
  update public.members
     set status = case
       when v_status = 'approved' then 'active'::member_status
       else 'pending'::member_status
     end
   where id = p_member_id;

  return jsonb_build_object(
    'application_id', v_application_id,
    'status', v_status,
    'reason', v_reason
  );
end;
$$;

-- Only the API service role may execute this function.
revoke all on function public.process_pcic_application(uuid)
  from public, anon, authenticated;

grant execute on function public.process_pcic_application(uuid)
  to service_role;
