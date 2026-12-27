-- M2-4 uses the existing project-scoped rubric_criteria table.
-- A deferred constraint allows retained criteria to exchange positions.
alter table public.rubric_criteria
  drop constraint rubric_criteria_project_id_position_key,
  add constraint rubric_criteria_project_id_position_key
    unique (project_id, position) deferrable initially deferred;

create or replace function app.can_manage_project(p_project uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select app.is_active_member() and exists (
    select 1
      from public.projects p
      join public.milestones m on m.id = p.milestone_id
      join public.tracks t on t.id = m.track_id
     where p.id = p_project
       and (app.is_admin() or
         (t.created_by = auth.uid() and app.is_mentor_of(t.domain_id)))
  );
$$;
revoke all on function app.can_manage_project(uuid) from public, anon;
grant execute on function app.can_manage_project(uuid) to authenticated;

drop policy rubric_criteria_select on public.rubric_criteria;
create policy rubric_criteria_select on public.rubric_criteria
  for select to authenticated
  using (
    app.is_active_member()
    and (app.project_is_published(project_id) or app.can_manage_project(project_id))
  );

-- Only the API may call this function. The actor is derived from its verified
-- bearer token. Recheck authorization and track status while holding the lock.
create or replace function public.save_project_rubric(
  p_project uuid, p_actor uuid, p_criteria jsonb
) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_track public.tracks%rowtype;
  v_item jsonb;
  v_id uuid;
  v_ids uuid[] := '{}';
  v_position integer := 0;
  v_weight numeric;
begin
  select t.* into v_track
    from public.projects p
    join public.milestones m on m.id = p.milestone_id
    join public.tracks t on t.id = m.track_id
   where p.id = p_project
   for update of t, p;
  if not found then
    raise exception using errcode = 'P0002', message = 'Project not found';
  end if;

  if not exists (
    select 1 from public.members a
     where a.id = p_actor and a.status = 'active'
       and (a.is_admin or (v_track.created_by = a.id and exists (
         select 1 from public.member_domains d
          where d.member_id = a.id and d.domain_id = v_track.domain_id and d.role = 'mentor'
       )))
  ) then
    raise exception using errcode = '42501', message = 'Forbidden';
  end if;
  if v_track.status <> 'draft' then
    raise exception using errcode = '55000', message = 'Only draft tracks can be edited';
  end if;
  if p_criteria is null or jsonb_typeof(p_criteria) <> 'array' then
    raise exception using errcode = '22023', message = 'Invalid criteria';
  end if;

  for v_item in select value from jsonb_array_elements(p_criteria) loop
    if jsonb_typeof(v_item) <> 'object'
       or jsonb_typeof(v_item->'name') is distinct from 'string'
       or length(btrim(v_item->>'name')) not between 1 and 120
       or jsonb_typeof(v_item->'weight') is distinct from 'number' then
      raise exception using errcode = '22023', message = 'Invalid criterion';
    end if;
    v_weight := (v_item->>'weight')::numeric;
    if v_weight <= 0 or v_weight > 100 or v_weight <> trunc(v_weight, 2) then
      raise exception using errcode = '22023', message = 'Invalid weight';
    end if;
    if v_item ? 'id' then
      v_id := (v_item->>'id')::uuid;
      if v_id is null or v_id = any(v_ids) or not exists (
        select 1 from public.rubric_criteria c where c.id = v_id and c.project_id = p_project
      ) then
        raise exception using errcode = '22023', message = 'Invalid criterion ID';
      end if;
      v_ids := array_append(v_ids, v_id);
    end if;
  end loop;

  -- The review_scores FK restricts deletion of criteria already in use.
  delete from public.rubric_criteria c
   where c.project_id = p_project and not (c.id = any(v_ids));

  for v_item in select value from jsonb_array_elements(p_criteria) loop
    v_position := v_position + 1;
    if v_item ? 'id' then
      update public.rubric_criteria
         set name = btrim(v_item->>'name'), weight = (v_item->>'weight')::numeric,
             position = v_position
       where id = (v_item->>'id')::uuid and project_id = p_project;
    else
      insert into public.rubric_criteria (project_id, position, name, weight)
      values (p_project, v_position, btrim(v_item->>'name'), (v_item->>'weight')::numeric);
    end if;
  end loop;
end;
$$;
revoke all on function public.save_project_rubric(uuid, uuid, jsonb)
  from public, anon, authenticated;
grant execute on function public.save_project_rubric(uuid, uuid, jsonb) to service_role;
