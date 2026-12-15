-- Fans following teams: only the server reads the devices; teams are public. Rolled back.
begin;
create or replace function pg_temp.expect_fail(sql text, label text) returns void language plpgsql as $$
begin
  begin execute sql; exception when others then return; end;
  raise exception 'FAIL (should have been refused): %', label;
end $$;
create or replace function pg_temp.check(cond boolean, label text) returns void language plpgsql as $$
begin if not coalesce(cond, false) then raise exception 'FAIL: %', label; end if; end $$;

insert into team_follows (endpoint, p256dh, auth, team_ids)
  values ('https://push.example/abc', 'k', 'a', array[(select team_id from public_teams limit 1)]);
select pg_temp.expect_fail($q$insert into team_follows (endpoint, p256dh, auth) values ('http://insecure', 'k', 'a')$q$, 'https only');

set local role anon;
select pg_temp.check((select count(*) from public_teams) > 0, 'anon sees the teams');
select pg_temp.expect_fail($q$select * from team_follows$q$, 'anon reads devices');
select pg_temp.expect_fail($q$insert into team_follows (endpoint, p256dh, auth) values ('https://x.example/1', 'k', 'a')$q$, 'anon writes devices');
select pg_temp.expect_fail($q$select * from fan_notices$q$, 'anon reads notices');
reset role;
set local role authenticated;
select pg_temp.expect_fail($q$select * from team_follows$q$, 'users read devices');
reset role;

select 'team_follows_test: OK';
rollback;
