CREATE OR REPLACE FUNCTION public.process_pcic_application(p_member_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_member record;
  v_email_match boolean;
  v_name_match boolean;
  v_application_id uuid;
  v_status application_status;
  v_reason text;
BEGIN
  -- Find and lock the registering member.
  SELECT id, email, full_name
    INTO v_member
    FROM public.members
   WHERE id = p_member_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Member not found';
  END IF;

  -- Check whether the email matches the official PCIC roster.
  SELECT EXISTS (
    SELECT 1
      FROM public.pcic_roster
     WHERE email IS NOT NULL
       AND lower(trim(email)) = lower(trim(v_member.email))
  )
  INTO v_email_match;

  IF v_email_match THEN
    v_status := 'approved';
    v_reason := 'Matched PCIC roster by email.';
  ELSE
    -- If email does not match, check the full name.
    SELECT EXISTS (
      SELECT 1
        FROM public.pcic_roster
       WHERE lower(trim(full_name)) = lower(trim(v_member.full_name))
    )
    INTO v_name_match;

    IF v_name_match THEN
      v_status := 'approved';
      v_reason := 'Matched PCIC roster by full name.';
    ELSE
      v_status := 'rejected';
      v_reason := 'You are not a PCIC member.';
    END IF;
  END IF;

  -- Update an existing application instead of leaving it pending.
  SELECT id
    INTO v_application_id
    FROM public.applications
   WHERE member_id = p_member_id
   ORDER BY created_at DESC
   LIMIT 1
   FOR UPDATE;

  IF v_application_id IS NULL THEN
    INSERT INTO public.applications (
      member_id,
      status,
      decided_at,
      decision_reason
    )
    VALUES (
      p_member_id,
      v_status,
      now(),
      v_reason
    )
    RETURNING id INTO v_application_id;
  ELSE
    UPDATE public.applications
       SET status = v_status,
           decided_at = now(),
           decision_reason = v_reason
     WHERE id = v_application_id;
  END IF;

  -- Synchronize the member's account status.
  UPDATE public.members
     SET status = CASE
       WHEN v_status = 'approved'
         THEN 'active'::member_status
       ELSE 'deactivated'::member_status
     END
   WHERE id = p_member_id;

  RETURN jsonb_build_object(
    'application_id', v_application_id,
    'status', v_status,
    'reason', v_reason
  );
END;
$function$;
