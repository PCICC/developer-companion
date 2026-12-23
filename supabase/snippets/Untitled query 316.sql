select table_name, column_name, data_type, is_nullable, column_default
from information_schema.columns
where table_schema = 'public' and table_name in ('members','applications')
order by table_name, ordinal_position;
select tgname, tgrelid::regclass as on_table, pg_get_triggerdef(oid) as definition
from pg_trigger
where not tgisinternal
  and tgrelid in ('auth.users'::regclass, 'public.members'::regclass, 'public.applications'::regclass);
   select conrelid::regclass as on_table, conname, pg_get_constraintdef(oid) as definition
from pg_constraint
where contype = 'c'
  and conrelid in ('public.members'::regclass, 'public.applications'::regclass);
  select t.typname, e.enumlabel
from pg_type t join pg_enum e on e.enumtypid = t.oid
order by t.typname, e.enumsortorder;