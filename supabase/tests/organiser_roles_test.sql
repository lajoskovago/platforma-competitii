-- Organiser roles: who grants what, what each role can do, the change log. Transaction, rolled back.
begin;
create or replace function pg_temp.as_user(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role','authenticated')::text, true);
$$;
create or replace function pg_temp.expect_fail(sql text, label text) returns void language plpgsql as $$
begin
  begin execute sql; exception when others then return; end;
  raise exception 'FAIL (should have been refused): %', label;
end $$;
create or replace function pg_temp.check(cond boolean, label text) returns void language plpgsql as $$
begin if not coalesce(cond, false) then raise exception 'FAIL: %', label; end if; end $$;

-- owner, organiser admin of SR5, competition manager of SR5, table nominator, a plain user
insert into auth.users (id, email, instance_id, aud, role) values
 ('00000000-0000-0000-0000-0000000001a1','owner.r@t.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000001a2','orgadmin.r@t.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000001a3','manager.r@t.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000001a4','table.r@t.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000001a5','plain.r@t.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated');
update profiles set role = 'master_admin' where id = '00000000-0000-0000-0000-0000000001a1';

-- two SR5 games without a group (national): one in an Oradea gym, one in another city
create temp table g (k text, v uuid);
insert into gyms (id, name, city) values ('00000000-0000-0000-0000-0000000001c1', 'Sala Test O', 'ORADEA'),
  ('00000000-0000-0000-0000-0000000001c2', 'Sala Test B', 'Baia Mare');
with x as (insert into games (competition, category_id, region, home_external, away_external, starts_at, gym_id) values ('national', (select id from categories where scope = 'national' limit 1), 'SR5', 'A', 'B', now() + interval '3 days', '00000000-0000-0000-0000-0000000001c1') returning id) insert into g select 'oradea', id from x;
with x as (insert into games (competition, category_id, region, home_external, away_external, starts_at, gym_id) values ('national', (select id from categories where scope = 'national' limit 1), 'SR5', 'A', 'B', now() + interval '3 days', '00000000-0000-0000-0000-0000000001c2') returning id) insert into g select 'other', id from x;
grant select on g to authenticated;

set local role authenticated;

-- only the owner names organiser admins
select pg_temp.as_user('00000000-0000-0000-0000-0000000001a5');
select pg_temp.expect_fail($q$select grant_organiser_role('00000000-0000-0000-0000-0000000001a5', 'SR5', 'organiser_admin')$q$, 'plain user grants');
select pg_temp.as_user('00000000-0000-0000-0000-0000000001a1');
select grant_organiser_role('00000000-0000-0000-0000-0000000001a2', 'SR5', 'organiser_admin');

-- the organiser admin grants inside SR5, not above their level, not in SR6
select pg_temp.as_user('00000000-0000-0000-0000-0000000001a2');
select pg_temp.check(can_manage_users(), 'organiser admin manages accounts');
select grant_organiser_role('00000000-0000-0000-0000-0000000001a3', 'SR5', 'competition_manager', 'Oradea');
select grant_organiser_role('00000000-0000-0000-0000-0000000001a4', 'SR5', 'nominations_table', ' Oradea ');
select pg_temp.expect_fail($q$select grant_organiser_role('00000000-0000-0000-0000-0000000001a5', 'SR5', 'organiser_admin')$q$, 'organiser admin names an organiser admin');
select pg_temp.expect_fail($q$select grant_organiser_role('00000000-0000-0000-0000-0000000001a5', 'SR6', 'competition_manager')$q$, 'grants in another organiser');
select pg_temp.expect_fail($q$select revoke_organiser_role((select id from organiser_roles where role = 'organiser_admin'))$q$, 'revokes own level');
select pg_temp.check((select count(*) from organiser_roles where organiser = 'SR5') = 3, 'organiser admin sees SR5 roles');

reset role;
select pg_temp.check((select city is null from organiser_roles where role = 'competition_manager'), 'city only for table nominations');
select pg_temp.check((select city = 'Oradea' from organiser_roles where role = 'nominations_table'), 'city trimmed');
set local role authenticated;

-- the competition manager runs SR5 but not accounts, roles or SR6
select pg_temp.as_user('00000000-0000-0000-0000-0000000001a3');
select pg_temp.check(is_admin(), 'manager is admin');
select pg_temp.check(can_admin_region('SR5') and not can_admin_region('SR6'), 'manager: SR5 only');
select pg_temp.check(not can_nominate_region('SR5'), 'manager needs a nominations role to nominate');
select pg_temp.check(can_edit_news(), 'manager edits news');
select pg_temp.check(not can_manage_users(), 'manager does not manage accounts');
select pg_temp.expect_fail($q$select grant_organiser_role('00000000-0000-0000-0000-0000000001a5', 'SR5', 'nominations_referees')$q$, 'manager grants');
update profiles set full_name = 'x' where id = '00000000-0000-0000-0000-0000000001a5';
select pg_temp.check((select count(*) from organiser_roles) = 1, 'manager sees only own role');

-- the table nominator nominates, but is not an admin
select pg_temp.as_user('00000000-0000-0000-0000-0000000001a4');
select pg_temp.check(can_nominate_region('SR5') and not can_nominate_region('SR6'), 'nominator: SR5 only');
select pg_temp.check(not is_admin() and not can_admin_region('SR5'), 'nominator is not an admin');
select pg_temp.check(not can_edit_news(), 'nominator does not edit news');
-- by kind and city: table positions in Oradea only, no referees
select pg_temp.check(can_nominate_position((select v from g where k = 'oradea'), 'scorer'), 'table in Oradea');
select pg_temp.check(not can_nominate_position((select v from g where k = 'oradea'), 'referee_1'), 'no referees');
select pg_temp.check(not can_nominate_position((select v from g where k = 'other'), 'scorer'), 'table elsewhere');

-- a news editor publishes news, nothing else
select pg_temp.as_user('00000000-0000-0000-0000-0000000001a1');
select grant_organiser_role('00000000-0000-0000-0000-0000000001a5', 'SR5', 'news_editor');
select pg_temp.as_user('00000000-0000-0000-0000-0000000001a5');
select pg_temp.check(can_edit_news() and not is_admin() and not can_nominate_region('SR5'), 'news editor: news only');
insert into news (slug, title, body, published) values ('test-roluri', 'Test', 'Text', false);
select pg_temp.check((select count(*) from news where slug = 'test-roluri') = 1, 'news editor sees drafts');
reset role;
delete from organiser_roles where role = 'news_editor';
set local role authenticated;

-- the organiser admin edits an account; the owner revokes; everything is logged
select pg_temp.as_user('00000000-0000-0000-0000-0000000001a2');
update profiles set full_name = 'Plain Renamed' where id = '00000000-0000-0000-0000-0000000001a5';
select pg_temp.as_user('00000000-0000-0000-0000-0000000001a1');
select revoke_organiser_role((select id from organiser_roles where role = 'competition_manager'));

reset role;
select pg_temp.check((select full_name from profiles where id = '00000000-0000-0000-0000-0000000001a5') = 'Plain Renamed', 'organiser admin edited the account');
select pg_temp.check((select count(*) from organiser_roles where user_id = '00000000-0000-0000-0000-0000000001a3') = 0, 'role revoked');
select pg_temp.check((select count(*) from role_changes where target_id in
  ('00000000-0000-0000-0000-0000000001a2','00000000-0000-0000-0000-0000000001a3','00000000-0000-0000-0000-0000000001a4','00000000-0000-0000-0000-0000000001a5')) = 5, 'changes logged');
select pg_temp.check((select actor_id = '00000000-0000-0000-0000-0000000001a1' from role_changes where action = 'revoke'
  and target_id = '00000000-0000-0000-0000-0000000001a3'), 'log names who did it');

-- visitors see nothing
set local role anon;
select pg_temp.expect_fail($q$select * from organiser_roles$q$, 'anon reads roles');
reset role;

select 'ALL ORGANISER ROLE TESTS PASSED' as result;
rollback;
