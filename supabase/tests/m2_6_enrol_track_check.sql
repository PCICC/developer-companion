-- Local-only reviewer check for public.enrol_track. Run against a local dev DB
-- as postgres; this script creates and removes one disposable member and tracks.
\set ON_ERROR_STOP on

create extension if not exists dblink with schema extensions;
set search_path = public, extensions, pg_catalog;

do $$
declare
  v_function oid := to_regprocedure('public.enrol_track(uuid,uuid)');
  v_withdraw_function oid := to_regprocedure('public.withdraw_track(uuid,uuid)');
begin
  if v_function is null then
    raise exception 'FAIL: public.enrol_track(uuid, uuid) does not exist';
  end if;

  if not (select prosecdef from pg_proc where oid = v_function) then
    raise exception 'FAIL: enrol_track is not SECURITY DEFINER';
  end if;
  if not coalesce(
    (select proconfig @> array['search_path=pg_catalog'] from pg_proc where oid = v_function),
    false
  ) then
    raise exception 'FAIL: enrol_track must pin search_path to pg_catalog';
  end if;
  if has_function_privilege('anon', v_function, 'EXECUTE')
     or has_function_privilege('authenticated', v_function, 'EXECUTE') then
    raise exception 'FAIL: anon or authenticated can execute enrol_track directly';
  end if;
  if not has_function_privilege('service_role', v_function, 'EXECUTE') then
    raise exception 'FAIL: service_role cannot execute enrol_track';
  end if;

  if not (select relrowsecurity from pg_class where oid = 'public.enrollments'::regclass) then
    raise exception 'FAIL: RLS is not enabled on public.enrollments';
  end if;
  if exists (
    select 1
      from pg_policies p
     where p.schemaname = 'public'
       and p.tablename = 'enrollments'
       and p.cmd in ('INSERT', 'UPDATE', 'ALL')
       and (p.roles && array['public', 'anon', 'authenticated']::name[])
  ) then
    raise exception 'FAIL: client role has an enrollment write policy';
  end if;
  if position('pg_advisory_xact_lock' in pg_get_functiondef(v_function)) = 0 then
    raise exception 'FAIL: enrol_track does not take the per-member advisory lock';
  end if;
  if v_withdraw_function is null then
    raise exception 'FAIL: public.withdraw_track(uuid, uuid) does not exist';
  end if;
  if not (select prosecdef from pg_proc where oid = v_withdraw_function)
     or not coalesce(
       (select proconfig @> array['search_path=pg_catalog'] from pg_proc where oid = v_withdraw_function),
       false
     ) then
    raise exception 'FAIL: withdraw_track SECURITY DEFINER/search_path is not hardened';
  end if;
  if has_function_privilege('anon', v_withdraw_function, 'EXECUTE')
     or has_function_privilege('authenticated', v_withdraw_function, 'EXECUTE')
     or not has_function_privilege('service_role', v_withdraw_function, 'EXECUTE') then
    raise exception 'FAIL: withdraw_track grants are not restricted to service_role';
  end if;
  if position('pg_advisory_xact_lock' in pg_get_functiondef(v_withdraw_function)) = 0 then
    raise exception 'FAIL: withdraw_track does not take the per-member advisory lock';
  end if;

  raise notice 'PASS: function, SECURITY DEFINER/search_path, grants, RLS and member lock';
end;
$$;

-- Fixed, test-owned IDs make reruns deterministic. Clean any prior interrupted run.
delete from public.tracks
 where id in (
   'f2600000-0000-4000-8000-000000000011',
   'f2600000-0000-4000-8000-000000000012',
   'f2600000-0000-4000-8000-000000000013'
 );
delete from auth.users where id = 'f2600000-0000-4000-8000-000000000001';

insert into auth.users (id)
values ('f2600000-0000-4000-8000-000000000001')
on conflict (id) do nothing;

insert into public.members (id, email, full_name, student_id, status)
values (
  'f2600000-0000-4000-8000-000000000001',
  'm2-6-enrol-check@invalid.example',
  'M2-6 Enrol Check',
  'M2-6-ENROL-CHECK',
  'active'
);

insert into public.tracks (id, domain_id, slug, title, status, created_by)
select v.id, d.id, v.slug, v.title, 'published', 'f2600000-0000-4000-8000-000000000001'
  from public.domains d
 cross join (values
   ('f2600000-0000-4000-8000-000000000011'::uuid, 'm2-6-enrol-check-1', 'M2-6 Check 1'),
   ('f2600000-0000-4000-8000-000000000012'::uuid, 'm2-6-enrol-check-2', 'M2-6 Check 2'),
   ('f2600000-0000-4000-8000-000000000013'::uuid, 'm2-6-enrol-check-3', 'M2-6 Check 3')
  ) as v(id, slug, title)
 where d.slug = 'code_crafters';

do $$
declare
  v_member constant uuid := 'f2600000-0000-4000-8000-000000000001';
  v_track_1 constant uuid := 'f2600000-0000-4000-8000-000000000011';
  v_track_2 constant uuid := 'f2600000-0000-4000-8000-000000000012';
  v_track_3 constant uuid := 'f2600000-0000-4000-8000-000000000013';
  v_id uuid;
  v_status public.enrollment_status;
begin
  perform public.enrol_track(v_member, v_track_1);
  perform public.enrol_track(v_member, v_track_2);

  begin
    perform public.enrol_track(v_member, v_track_3);
    raise exception 'FAIL: third active track was accepted';
  exception when sqlstate 'P0001' then
    if sqlerrm <> 'max_active_tracks_reached' then raise; end if;
  end;

  perform public.withdraw_track(v_member, v_track_2);
  select status into v_status
    from public.enrollments where member_id = v_member and track_id = v_track_2;
  if v_status <> 'withdrawn' then
    raise exception 'FAIL: active enrollment did not withdraw';
  end if;
  select (public.enrol_track(v_member, v_track_2)).id into v_id;
  select status into v_status from public.enrollments where id = v_id;
  if v_status <> 'active' then
    raise exception 'FAIL: a withdrawn enrollment did not reactivate';
  end if;
  raise notice 'PASS: third active enrollment blocked; withdrawn enrollment reactivates';
end;
$$;

-- Start with one active track, hold the same member lock, then release two
-- competing enrol calls together. Exactly one may create the second active row.
select public.withdraw_track(
  'f2600000-0000-4000-8000-000000000001',
  'f2600000-0000-4000-8000-000000000012'
);

create temp table m26_enrol_check_outcome (ok boolean not null, detail text not null);

do $$
declare
  v_member constant uuid := 'f2600000-0000-4000-8000-000000000001';
  v_track_2 constant uuid := 'f2600000-0000-4000-8000-000000000012';
  v_track_3 constant uuid := 'f2600000-0000-4000-8000-000000000013';
  -- For local psql runs, set pcic.dblink_conninfo to a complete libpq string
  -- (including password) at runtime. Without it, libpq can use .pgpass.
  v_connection text := coalesce(
    nullif(current_setting('pcic.dblink_conninfo', true), ''),
    format('dbname=%s user=%s', current_database(), current_user)
  );
  v_pid_a integer;
  v_pid_b integer;
  v_waiting integer := 0;
  v_tries integer;
  v_rows_a integer;
  v_rows_b integer;
  v_active_count integer;
  v_sent integer;
  v_connection_name text;
  v_failure text;
begin
  perform dblink_connect('m26_lock', v_connection);
  perform dblink_connect('m26_worker_a', v_connection);
  perform dblink_connect('m26_worker_b', v_connection);
  perform dblink_exec('m26_lock', 'begin');

  v_sent := dblink_send_query(
    'm26_lock',
    format('select pg_advisory_xact_lock(hashtextextended(%L, 0)) is null', v_member::text)
  );
  if v_sent <> 1 then raise exception 'FAIL: could not hold the member advisory lock'; end if;
  perform locked
    from dblink_get_result('m26_lock') as result(locked boolean);

  select pid into v_pid_a
    from extensions.dblink('m26_worker_a', 'select pg_backend_pid()') as result(pid integer);
  select pid into v_pid_b
    from extensions.dblink('m26_worker_b', 'select pg_backend_pid()') as result(pid integer);

  v_sent := dblink_send_query(
    'm26_worker_a',
    format('select true from public.enrol_track(%L::uuid, %L::uuid)', v_member::text, v_track_2::text)
  );
  if v_sent <> 1 then raise exception 'FAIL: could not start enrollment worker A'; end if;
  v_sent := dblink_send_query(
    'm26_worker_b',
    format('select true from public.enrol_track(%L::uuid, %L::uuid)', v_member::text, v_track_3::text)
  );
  if v_sent <> 1 then raise exception 'FAIL: could not start enrollment worker B'; end if;

  for v_tries in 1..100 loop
    perform pg_stat_clear_snapshot();
    select count(*) into v_waiting
      from pg_stat_activity
     where pid in (v_pid_a, v_pid_b)
       and wait_event_type = 'Lock'
       and wait_event = 'advisory';
    exit when v_waiting = 2;
    perform pg_sleep(0.02);
  end loop;
  if v_waiting <> 2 then
    raise exception 'FAIL: both enrollment calls did not wait on the member lock';
  end if;

  perform dblink_exec('m26_lock', 'commit');
  for v_tries in 1..250 loop
    exit when dblink_is_busy('m26_worker_a') = 0
          and dblink_is_busy('m26_worker_b') = 0;
    perform pg_sleep(0.02);
  end loop;
  if dblink_is_busy('m26_worker_a') <> 0
     or dblink_is_busy('m26_worker_b') <> 0 then
    raise exception 'FAIL: concurrent enrollment calls did not finish';
  end if;

  select count(*) into v_rows_a
    from dblink_get_result('m26_worker_a', false)
      as result(enrolled boolean);
  select count(*) into v_rows_b
    from dblink_get_result('m26_worker_b', false)
      as result(enrolled boolean);
  perform 1 from dblink_get_result('m26_worker_a', false) as result(enrolled boolean);
  perform 1 from dblink_get_result('m26_worker_b', false) as result(enrolled boolean);

  if v_rows_a + v_rows_b <> 1 then
    raise exception 'FAIL: concurrent calls succeeded % times, expected exactly once', v_rows_a + v_rows_b;
  end if;
  select count(*) into v_active_count
    from public.enrollments
   where member_id = v_member and status = 'active';
  if v_active_count <> 2 then
    raise exception 'FAIL: concurrent calls left % active tracks, expected 2', v_active_count;
  end if;

  perform dblink_disconnect('m26_worker_a');
  perform dblink_disconnect('m26_worker_b');
  perform dblink_disconnect('m26_lock');
  insert into pg_temp.m26_enrol_check_outcome values (true, 'concurrent calls serialized at the cap');
  raise notice 'PASS: concurrent calls serialized; one got the last slot and one was capped';
exception when others then
  v_failure := sqlerrm;
  foreach v_connection_name in array coalesce(dblink_get_connections(), array[]::text[]) loop
    if v_connection_name = any(array['m26_lock', 'm26_worker_a', 'm26_worker_b']) then
      begin
        if dblink_is_busy(v_connection_name) = 1 then
          perform dblink_cancel_query(v_connection_name);
        end if;
        perform enrolled from dblink_get_result(v_connection_name, false) as result(enrolled boolean);
        perform enrolled from dblink_get_result(v_connection_name, false) as result(enrolled boolean);
        if v_connection_name = 'm26_lock' then
          perform dblink_exec(v_connection_name, 'rollback');
        end if;
        perform dblink_disconnect(v_connection_name);
      exception when others then
        begin
          perform dblink_disconnect(v_connection_name);
        exception when others then
          null;
        end;
      end;
    end if;
  end loop;

  delete from public.tracks
   where id in (
     'f2600000-0000-4000-8000-000000000011',
     'f2600000-0000-4000-8000-000000000012',
     'f2600000-0000-4000-8000-000000000013'
   );
  delete from auth.users where id = 'f2600000-0000-4000-8000-000000000001';
  insert into pg_temp.m26_enrol_check_outcome values (false, v_failure);
  raise notice 'FAIL: dblink concurrency check: %', v_failure;
end;
$$;

do $$
declare
  v_outcome pg_temp.m26_enrol_check_outcome%rowtype;
begin
  select * into v_outcome from pg_temp.m26_enrol_check_outcome;
  if not v_outcome.ok then
    raise exception 'FAIL: dblink concurrency check: %', v_outcome.detail;
  end if;
end;
$$;

-- Remove only the fixture IDs owned by this check.
delete from public.tracks
 where id in (
   'f2600000-0000-4000-8000-000000000011',
   'f2600000-0000-4000-8000-000000000012',
   'f2600000-0000-4000-8000-000000000013'
 );
delete from auth.users where id = 'f2600000-0000-4000-8000-000000000001';
