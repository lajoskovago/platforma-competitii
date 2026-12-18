-- Owner dashboard: only the platform owner can read the usage counts. Rolled back.
begin;
create or replace function pg_temp.as_user(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role','authenticated')::text, true);
$$;
create or replace function pg_temp.expect_fail(sql text, label text) returns void language plpgsql as $$
begin
  begin execute sql; exception when others then return; end;
  raise exception 'FAIL (should have been refused): %', label;
end $$;

insert into auth.users (id, email, instance_id, aud, role) values
 ('00000000-0000-0000-0000-0000000000a1','user.os@t.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000000a2','owner.os@t.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated');
update profiles set role = 'master_admin' where id = '00000000-0000-0000-0000-0000000000a2';

set local role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select pg_temp.expect_fail($$select public.owner_stats('2026-09-01')$$, 'ordinary user reads stats');

select pg_temp.as_user('00000000-0000-0000-0000-0000000000a2');
do $$ begin
  if (public.owner_stats('2026-09-01') -> 'users' ->> 'total')::int < 2 then raise exception 'FAIL: owner gets counts'; end if;
  if jsonb_array_length(public.owner_stats('2026-09-01') -> 'weekly') <> 12 then raise exception 'FAIL: 12 weeks'; end if;
end $$;

reset role;
set local role anon;
select pg_temp.expect_fail($$select public.owner_stats('2026-09-01')$$, 'anonymous reads stats');
rollback;
