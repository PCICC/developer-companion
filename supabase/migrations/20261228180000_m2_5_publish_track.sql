-- M2-5: Publish a learning track.
-- Publication is atomic: lock the track, validate its contents,
-- then change its status.

create or replace function public.publish_track(
  p_track uuid,
  p_actor uuid
) returns public.tracks
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_track public.tracks%rowtype;
begin
  -- Lock the track so rubric changes and publication cannot
  -- happen simultaneously.
  select t.*
    into v_track
    from public.tracks t
   where t.id = p_track
   for update;

  if not found then
    raise exception using
      errcode = 'P0002',
      message = 'Track not found';
  end if;

  -- Recheck the actor's active status and authorization.
  if not exists (
    select 1
      from public.members a
     where a.id = p_actor
       and a.status = 'active'
       and (
         a.is_admin
         or (
           v_track.created_by = a.id
           and exists (
             select 1
               from public.member_domains d
              where d.member_id = a.id
                and d.domain_id = v_track.domain_id
                and d.role = 'mentor'
           )
         )
       )
  ) then
    raise exception using
      errcode = '42501',
      message = 'Forbidden';
  end if;

  -- Only draft tracks can be published.
  if v_track.status <> 'draft' then
    raise exception using
      errcode = '55000',
      message = 'Only draft tracks can be published';
  end if;

  -- A track must contain at least one milestone.
  if not exists (
    select 1
      from public.milestones m
     where m.track_id = p_track
  ) then
    raise exception using
      errcode = '22023',
      message = 'Track must have at least one milestone';
  end if;

  -- A track must contain at least one project.
  if not exists (
    select 1
      from public.projects p
      join public.milestones m on m.id = p.milestone_id
     where m.track_id = p_track
  ) then
    raise exception using
      errcode = '22023',
      message = 'Track must have at least one project';
  end if;

  -- Every project must have a complete project brief.
  if exists (
    select 1
      from public.projects p
      join public.milestones m on m.id = p.milestone_id
     where m.track_id = p_track
       and (
         length(btrim(p.title)) = 0
         or length(btrim(p.problem_statement)) = 0
         or not exists (
           select 1
            from unnest(p.deliverables) AS deliverable(value)
            where length(btrim(value)) > 0
         )
       )
  ) then
    raise exception using
      errcode = '22023',
      message = 'Every project must have a title, problem statement, and at least one deliverable';
  end if;

  -- Every project must have rubric criteria whose weights total 100.
  if exists (
    select 1
      from public.projects p
      join public.milestones m on m.id = p.milestone_id
      left join public.rubric_criteria c on c.project_id = p.id
     where m.track_id = p_track
     group by p.id
    having count(c.id) = 0
        or coalesce(sum(c.weight), 0) <> 100
  ) then
    raise exception using
      errcode = '22023',
      message = 'Every project must have a complete rubric with weights totaling 100';
  end if;

  -- All checks passed. Publish the track.
  update public.tracks
     set status = 'published',
         published_at = now()
   where id = p_track
   returning * into v_track;

  return v_track;
end;
$$;

-- Only the API service role may call this function.
revoke all on function public.publish_track(uuid, uuid)
  from public, anon, authenticated;

grant execute on function public.publish_track(uuid, uuid)
  to service_role;