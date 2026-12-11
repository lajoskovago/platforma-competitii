-- Players, licences, transfers and game rosters. Transaction, rolled back.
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

-- people: a coach of U-BT Gri, an admin, a table official, a coach of another club
insert into auth.users (id, email, instance_id, aud, role) values
 ('00000000-0000-0000-0000-0000000000e1','coach.ubt@t.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000000e2','admin.p@t.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000000e3','scorer.p@t.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000000e4','coach.other@t.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated');
update profiles set role = 'master_admin' where id = '00000000-0000-0000-0000-0000000000e2';
update profiles set is_table_official = true, region = 'SR6' where id = '00000000-0000-0000-0000-0000000000e3';
insert into team_coaches (team_id, user_id) select id, '00000000-0000-0000-0000-0000000000e1' from teams where name = 'U-BT Gri' and category_id = (select id from categories where code = 'U10M');
insert into team_coaches (team_id, user_id) select id, '00000000-0000-0000-0000-0000000000e4' from teams where name = 'BeSport Basketball' and category_id = (select id from categories where code = 'U10M');

-- a game U-BT Gri vs BeSport in their group, with the scorer nominated
create temp table g as
  select gen_random_uuid() as id,
         (select id from teams where name = 'U-BT Gri' and category_id = (select id from categories where code = 'U10M')) as ubt,
         (select id from teams where name = 'BeSport Basketball' and category_id = (select id from categories where code = 'U10M')) as bes;
insert into games (id, competition, category_id, region, home_team_id, away_team_id, starts_at)
  select id, 'national', (select id from categories where code = 'U10M'), 'SR6', ubt, bes, now() + interval '1 day' from g;
insert into game_officials (game_id, position, user_id, status) select id, 'scorer', '00000000-0000-0000-0000-0000000000e3', 'accepted' from g;
grant select on g to authenticated;

set local role authenticated;

-- coach adds a player of his club: licence = birth year + counter
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1');
insert into players (first_name, last_name, birth_date, gender, club_id, jersey_number)
  select ' Andrei ', 'Popescu', '2014-03-02', 'M', club_id, '7' from teams where name = 'U-BT Gri' limit 1;
select pg_temp.check((select licence ~ '^2014-[0-9]{5}$' from players where last_name = 'Popescu'), 'licence format');
select pg_temp.check((select first_name = 'Andrei' from players where last_name = 'Popescu'), 'names trimmed');
select pg_temp.expect_fail($q$update players set licence = '2014-99999' where last_name = 'Popescu'$q$, 'licence change');
select pg_temp.expect_fail($q$update players set club_id = (select id from clubs where name = 'Valbon Arad') where last_name = 'Popescu'$q$,
  'coach transfers a player');
select pg_temp.expect_fail($q$insert into players (first_name, last_name, birth_date, gender, club_id)
  select 'X', 'Y', '2014-01-01', 'M', id from clubs where name = 'Valbon Arad'$q$, 'coach adds a player to another club');

-- assign to own team; not to another club's team
insert into player_teams select p.id, t.id from players p, teams t where p.last_name = 'Popescu' and t.name = 'U-BT Gri' and t.category_id = (select id from categories where code = 'U10M');
select pg_temp.check((select count(*) from player_teams pt join players p on p.id = pt.player_id where p.last_name = 'Popescu') = 1, 'assigned to team');
select pg_temp.expect_fail($q$insert into player_teams select p.id, t.id from players p, teams t where p.last_name = 'Popescu' and t.name = 'BeSport Basketball' and t.category_id = (select id from categories where code = 'U10M')$q$,
  'assign to another club''s team');

-- roster: coach picks the player, captain, max 12, unique numbers
insert into game_rosters (game_id, team_id, player_id, jersey_number, is_captain)
  select g.id, g.ubt, p.id, '7', true from g, players p where p.last_name = 'Popescu';
select pg_temp.check((select count(*) from game_rosters) = 1, 'coach adds roster row');
insert into players (first_name, last_name, birth_date, gender, club_id)
  select 'P' || i, 'Test' || i, '2014-01-01', 'M', (select id from clubs where name = 'U-BT') from generate_series(1, 12) i;
insert into game_rosters (game_id, team_id, player_id, jersey_number)
  select g.id, g.ubt, p.id, (10 + row_number() over (order by p.last_name))::text from g, players p where p.last_name like 'Test%' and p.last_name <> 'Test12';
select pg_temp.check((select count(*) from game_rosters) = 12, '12 players');
select pg_temp.expect_fail($q$insert into game_rosters (game_id, team_id, player_id, jersey_number)
  select g.id, g.ubt, p.id, '99' from g, players p where p.last_name = 'Test12'$q$, '13th player');
delete from game_rosters where player_id = (select id from players where last_name = 'Test11');
select pg_temp.expect_fail($q$insert into game_rosters (game_id, team_id, player_id, jersey_number)
  select g.id, g.ubt, p.id, '7' from g, players p where p.last_name = 'Test12'$q$, 'duplicate jersey number');
select pg_temp.expect_fail($q$insert into game_rosters (game_id, team_id, player_id, jersey_number, is_captain)
  select g.id, g.ubt, p.id, '55', true from g, players p where p.last_name = 'Test12'$q$, 'second captain');
insert into game_team_staff (game_id, team_id, head_coach) select id, ubt, 'Ion Antrenor' from g;
create temp table p12 as select id from players where last_name = 'Test12';

-- the other club's coach cannot see or touch this roster
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e4');
select pg_temp.check((select count(*) from players where last_name = 'Popescu') = 0, 'other coach does not see the player');
select pg_temp.check((select count(*) from game_rosters r join g on g.id = r.game_id where r.team_id = g.ubt) = 0, 'other coach does not see the roster');
select pg_temp.expect_fail($q$insert into game_rosters (game_id, team_id, player_id, jersey_number)
  select g.id, g.ubt, p12.id, '1' from g, p12$q$, 'other coach edits roster');

-- the game starts: the coach can no longer change the roster, the scorer can
reset role;
update games set scoresheet_started_at = now() where id = (select id from g);
set local role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1');
delete from game_rosters where player_id = (select id from players where last_name = 'Test10');
select pg_temp.check((select count(*) from game_rosters where player_id = (select id from players where last_name = 'Test10')) = 1,
  'coach cannot remove after start');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e3');
select pg_temp.check((select count(*) from players where last_name = 'Popescu') = 1, 'official sees players');
insert into game_rosters (game_id, team_id, player_id, jersey_number)
  select g.id, g.ubt, p.id, '44' from g, players p where p.last_name = 'Test12';
select pg_temp.check((select count(*) from game_rosters where jersey_number = '44') = 1, 'official edits after start');

-- save the whole list in one step: coach refused after the start, official can swap numbers
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1');
select pg_temp.expect_fail($q$select public.save_game_roster((select id from g), (select ubt from g), '[]'::jsonb, null, null)$q$,
  'coach saves list after start');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e3');
select public.save_game_roster((select id from g), (select ubt from g),
  jsonb_build_array(
    jsonb_build_object('player_id', (select id from players where last_name = 'Popescu'), 'jersey_number', '44', 'is_captain', true),
    jsonb_build_object('player_id', (select id from players where last_name = 'Test12'), 'jersey_number', '7')),
  'Ion Antrenor', ' ');
select pg_temp.check((select count(*) from game_rosters) = 2, 'list replaced');
select pg_temp.check((select r.jersey_number from game_rosters r join players p on p.id = r.player_id where p.last_name = 'Popescu') = '44',
  'numbers swapped');
select pg_temp.check((select assistant_coach is null from game_team_staff), 'blank assistant stored as empty');

-- admin transfer: history kept, old club teams dropped, licence unchanged
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e2');
create temp table lic as select licence from players where last_name = 'Popescu';
update players set club_id = (select id from clubs where name = 'Valbon Arad') where last_name = 'Popescu';
select pg_temp.check((select count(*) from player_transfers t join players p on p.id = t.player_id where p.last_name = 'Popescu') = 1, 'transfer logged');
select pg_temp.check((select count(*) from player_teams pt join players p on p.id = pt.player_id where p.last_name = 'Popescu') = 0, 'old teams removed');
select pg_temp.check((select licence from players where last_name = 'Popescu') = (select licence from lic), 'licence kept');

select 'ALL PLAYER TESTS PASSED' as result;
rollback;
