-- Merging a duplicate club. Transaction, rolled back.
begin;
-- these tests check the nomination rules: SR6 uses them here
update public.region_settings set nominations = true;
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

insert into auth.users (id, email, instance_id, aud, role) values
 ('00000000-0000-0000-0000-0000000000b1','admin.merge@t.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000000b2','mgr.merge@t.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated');
update profiles set region = 'SR5' where id = '00000000-0000-0000-0000-0000000000b1';
insert into organiser_roles (organiser, user_id, role) select 'SR5', id, 'competition_manager' from profiles where id = '00000000-0000-0000-0000-0000000000b1';

-- a duplicate club from the sign-up, with a national team, a player and its manager
insert into clubs (id, name, city, region, needs_review) values
 ('00000000-0000-0000-0000-00000000c001', 'C.S.M. Test Oradea', 'Oradea', 'SR5', true),
 ('00000000-0000-0000-0000-00000000c002', 'CSM Test Oradea', 'Oradea', 'SR5', false),
 ('00000000-0000-0000-0000-00000000c003', 'Club SR6', 'Cluj', 'SR6', false);
insert into teams (id, club_id, category_id, name) values
 ('00000000-0000-0000-0000-00000000d001', '00000000-0000-0000-0000-00000000c001', (select id from categories where code = 'U16M' and scope = 'national'), 'CSM Test U16');
insert into players (first_name, last_name, birth_date, gender, club_id) values
 ('Ion', 'Merge', '2010-01-01', 'M', '00000000-0000-0000-0000-00000000c001');
insert into club_managers (club_id, user_id) values ('00000000-0000-0000-0000-00000000c001', '00000000-0000-0000-0000-0000000000b2');

set local role authenticated;

-- the club manager cannot merge
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b2');
select pg_temp.expect_fail($q$select merge_clubs('00000000-0000-0000-0000-00000000c001', '00000000-0000-0000-0000-00000000c002')$q$, 'manager merges');

-- a regional admin cannot merge into a club of another region
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b1');
select pg_temp.expect_fail($q$select merge_clubs('00000000-0000-0000-0000-00000000c001', '00000000-0000-0000-0000-00000000c003')$q$, 'other region');

select merge_clubs('00000000-0000-0000-0000-00000000c001', '00000000-0000-0000-0000-00000000c002');
reset role;
select pg_temp.check(not exists (select 1 from clubs where id = '00000000-0000-0000-0000-00000000c001'), 'duplicate deleted');
select pg_temp.check((select club_id from teams where id = '00000000-0000-0000-0000-00000000d001') = '00000000-0000-0000-0000-00000000c002', 'team moved');
select pg_temp.check((select club_id from players where last_name = 'Merge') = '00000000-0000-0000-0000-00000000c002', 'player moved');
select pg_temp.check((select licence from players where last_name = 'Merge') like '2010-%', 'licence kept');
select pg_temp.check(not exists (select 1 from player_transfers t join players p on p.id = t.player_id where p.last_name = 'Merge'), 'no transfer recorded');
select pg_temp.check(exists (select 1 from club_managers where club_id = '00000000-0000-0000-0000-00000000c002' and user_id = '00000000-0000-0000-0000-0000000000b2'), 'manager moved');

select 'club_merge tests passed';
rollback;
