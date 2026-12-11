-- Player lists for games not on the platform. Transaction, rolled back.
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

-- a coach of U-BT Gri U10M and a coach of another club
insert into auth.users (id, email, instance_id, aud, role) values
 ('00000000-0000-0000-0000-0000000000a1','coach.list@t.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000000a2','coach.list2@t.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated');
create temp table t as
  select (select id from teams where name = 'U-BT Gri' and category_id = (select id from categories where code = 'U10M')) as ubt,
         (select id from teams where name = 'BeSport Basketball' and category_id = (select id from categories where code = 'U10M')) as bes;
grant select on t to authenticated;
insert into team_coaches (team_id, user_id) select ubt, '00000000-0000-0000-0000-0000000000a1' from t;
insert into team_coaches (team_id, user_id) select bes, '00000000-0000-0000-0000-0000000000a2' from t;

set local role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');

-- players of the club, one with an FRB licence
insert into players (first_name, last_name, birth_date, gender, club_id, jersey_number, frb_licence)
  select 'Ion', 'Listă', '2014-01-01', 'M', club_id, '4', ' 12345 ' from teams where id = (select ubt from t);
insert into players (first_name, last_name, birth_date, gender, club_id, jersey_number)
  select 'Dan', 'Listă', '2014-01-02', 'M', club_id, '5' from teams where id = (select ubt from t);
select pg_temp.check((select count(*) from players where last_name = 'Listă') = 2, 'players added');

-- the coach creates a list and saves its players
create temp table l as select gen_random_uuid() as id;
grant select on l to authenticated;
insert into team_lists (id, team_id, opponent, competition, game_date, place)
  select (select id from l), ubt, ' CSM București ', 'Campionatul Național U14', '2026-12-20', 'București' from t;
select pg_temp.check((select opponent from team_lists where id = (select id from l)) = 'CSM București', 'opponent trimmed');
select save_team_list_players((select id from l),
  (select jsonb_agg(jsonb_build_object('player_id', id, 'jersey_number', jersey_number, 'is_captain', jersey_number = '4'))
     from players where last_name = 'Listă'));
select pg_temp.check((select count(*) from team_list_players where list_id = (select id from l)) = 2, 'list saved');
-- swap the numbers in one save
select save_team_list_players((select id from l),
  (select jsonb_agg(jsonb_build_object('player_id', id, 'jersey_number', case jersey_number when '4' then '5' else '4' end, 'is_captain', jersey_number = '4'))
     from players where last_name = 'Listă'));
select pg_temp.check((select count(*) from team_list_players where list_id = (select id from l) and jersey_number = '5' and is_captain) = 1, 'numbers swapped');
select pg_temp.expect_fail($q$insert into team_list_players (list_id, player_id, jersey_number)
  select (select id from l), id, '4' from players where last_name = 'Listă' limit 1$q$, 'same player twice');

-- the other club's coach sees nothing and cannot write
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a2');
select pg_temp.check((select count(*) from team_lists where id = (select id from l)) = 0, 'other coach does not see the list');
select pg_temp.expect_fail($q$select save_team_list_players((select id from l), '[]'::jsonb)$q$, 'other coach saves the list');
select pg_temp.expect_fail($q$insert into team_lists (team_id, opponent, game_date) select ubt, 'X', '2026-12-20' from t$q$, 'other coach creates a list for a foreign team');
-- a player of another club cannot go on a list
insert into team_lists (team_id, opponent, game_date) select bes, 'Y', '2026-12-20' from t;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a2');
select pg_temp.expect_fail($q$insert into team_list_players (list_id, player_id, jersey_number)
  select (select id from team_lists where opponent = 'Y'), (select id from players where last_name = 'Listă' limit 1), '9'$q$, 'player of another club');

select 'team_lists tests passed';
rollback;
