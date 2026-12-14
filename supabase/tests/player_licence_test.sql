-- Who may open a player's FRB licence document. Transaction, rolled back.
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
 ('00000000-0000-0000-0000-0000000000f1','coach.lic@t.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000000f2','ref.lic@t.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000000f3','ref2.lic@t.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000000f4','coach2.lic@t.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated');
update profiles set is_referee = true, region = 'SR6' where id in ('00000000-0000-0000-0000-0000000000f2', '00000000-0000-0000-0000-0000000000f3');
create temp table t as
  select (select id from teams where name = 'U-BT Gri' and category_id = (select id from categories where code = 'U10M')) as ubt,
         (select id from teams where name = 'BeSport Basketball' and category_id = (select id from categories where code = 'U10M')) as bes;
insert into team_coaches (team_id, user_id) select ubt, '00000000-0000-0000-0000-0000000000f1' from t;
insert into team_coaches (team_id, user_id) select bes, '00000000-0000-0000-0000-0000000000f4' from t;
create temp table pl as select gen_random_uuid() as id;
insert into players (id, first_name, last_name, birth_date, gender, club_id, frb_licence_file)
  select (select id from pl), 'Ion', 'Lic', '2014-01-01', 'M', club_id, 'x/y/z.pdf' from teams where id = (select ubt from t);
-- a game U-BT vs BeSport with referee f2 nominated, the player on U-BT's list
create temp table g as select gen_random_uuid() as id;
insert into games (id, competition, category_id, region, home_team_id, away_team_id, starts_at)
  select (select id from g), 'national', (select id from categories where code = 'U10M'), 'SR6', ubt, bes, now() + interval '1 day' from t;
insert into game_officials (game_id, position, user_id, status) select id, 'referee_1', '00000000-0000-0000-0000-0000000000f2', 'accepted' from g;
insert into game_rosters (game_id, team_id, player_id, jersey_number) select (select id from g), ubt, (select id from pl), '7' from t;
grant select on pl to authenticated;

set local role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1');
select pg_temp.check(can_view_player_licence((select id from pl)), 'club coach sees it');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f2');
select pg_temp.check(can_view_player_licence((select id from pl)), 'referee of the game sees it');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f3');
select pg_temp.check(not can_view_player_licence((select id from pl)), 'other referee does not');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f4');
select pg_temp.check(not can_view_player_licence((select id from pl)), 'opponent coach does not');

-- FRB eID: the club sets the link; the cached card is written only by the server
reset role;
update players set frb_eid = '{"status":"Active"}', frb_eid_checked_at = now() where id = (select id from pl);
set local role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1');
update players set frb_eid = '{"status":"Fake"}' where id = (select id from pl);
select pg_temp.check((select frb_eid ->> 'status' from players where id = (select id from pl)) = 'Active', 'coach cannot write the cached card');
select pg_temp.expect_fail($q$update players set frb_eid_url = 'https://evil.example/x' where id = (select id from pl)$q$, 'only yourpass links');
update players set frb_eid_url = 'https://get.yourpass.eu/fc6e7119-d830-4837-9a01-5d98a104262a' where id = (select id from pl);
select pg_temp.check((select frb_eid is null and frb_eid_url is not null from players where id = (select id from pl)), 'new link clears the old card');

select 'player_licence tests passed';
rollback;
