-- Region without nominations (SR6): every official of the region keeps its games' sheets,
-- names are typed and any of them signs any line; other regions unchanged. Rolled back.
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

update public.region_settings set nominations = true where region = 'SR5';
update public.region_settings set nominations = false where region = 'SR6';

insert into auth.users (id, email, instance_id, aud, role) values
 ('00000000-0000-0000-0000-0000000006b1','ref.sr6@nn.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000006b2','tab.sr6@nn.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000006b3','ref.sr5@nn.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000006b4','user.sr6@nn.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated');
update profiles set is_referee = true, region = 'SR6', full_name = 'Arbitru Sase' where id = '00000000-0000-0000-0000-0000000006b1';
update profiles set is_table_official = true, region = 'SR6', full_name = 'Oficial Sase' where id = '00000000-0000-0000-0000-0000000006b2';
update profiles set is_referee = true, region = 'SR5' where id = '00000000-0000-0000-0000-0000000006b3';
update profiles set region = 'SR6' where id = '00000000-0000-0000-0000-0000000006b4';

create temp table g as
  select gen_random_uuid() as sr6, gen_random_uuid() as sr5,
         (select id from teams where name = 'U-BT Gri' and category_id = (select id from categories where code = 'U10M')) as ubt,
         (select id from teams where name = 'BeSport Basketball' and category_id = (select id from categories where code = 'U10M')) as bes;
grant select on g to authenticated;
-- the officials' region follows the host: the home team's club for games outside groups
update clubs set region = 'SR6' where id = (select club_id from teams where id = (select ubt from g));
update clubs set region = 'SR5' where id = (select club_id from teams where id = (select bes from g));
insert into games (id, competition, category_id, region, home_team_id, away_team_id, starts_at)
  select sr6, 'friendly', (select id from categories where code = 'U10M'), 'SR6', ubt, bes, now() from g;
insert into games (id, competition, category_id, region, home_team_id, away_team_id, starts_at)
  select sr5, 'friendly', (select id from categories where code = 'U10M'), 'SR5', bes, ubt, now() from g;

set local role authenticated;

-- SR6 officials are officials of the SR6 game without any nomination; not of the SR5 one
select pg_temp.as_user('00000000-0000-0000-0000-0000000006b1');
select pg_temp.check(public.is_game_official((select sr6 from g)), 'SR6 referee keeps SR6 game');
select pg_temp.check(not public.is_game_official((select sr5 from g)), 'SR6 referee not SR5 game');
select pg_temp.as_user('00000000-0000-0000-0000-0000000006b3');
select pg_temp.check(not public.is_game_official((select sr6 from g)), 'SR5 referee not SR6 game');
select pg_temp.as_user('00000000-0000-0000-0000-0000000006b4');
select pg_temp.check(not public.is_game_official((select sr6 from g)), 'non-official of SR6');

-- an SR6 table official opens the sheet, types the names, everyone signs any line after the end
select pg_temp.as_user('00000000-0000-0000-0000-0000000006b2');
create temp table sh as select public.open_scoresheet((select sr6 from g), 10) as id;
grant select on sh to authenticated;
select public.sheet_quick_add((select id from sh), 'home', 'Ana', 'Gazda', '7');
select public.set_sheet_official_name((select id from sh), 'scorer', 'Oficial Sase');
select public.set_sheet_official_name((select id from sh), 'referee_1', 'Popescu Ion');
select pg_temp.check((select official_names ->> 'referee_1' from scoresheets where id = (select id from sh)) = 'Popescu Ion', 'typed name');
select pg_temp.check(public.sheet_sign_roles((select id from sh)) = array['coach_home', 'coach_away', 'doctor'], 'while live: only the coaches'' lines (on the keeper''s phone)');
insert into sheet_events (id, sheet_id, period, side, sheet_player_id, kind, points)
  select gen_random_uuid(), (select id from sh), 1, 'home', (select id from sheet_players where sheet_id = (select id from sh)), 'score', 2;
select public.end_scoresheet((select id from sh));
select pg_temp.check(cardinality(public.sheet_sign_roles((select id from sh))) = 8, 'all lines + doctor after the end');
select public.sign_sheet((select id from sh), 'scorer', 'data:image/png;base64,iVBORw0KGgo=');
select pg_temp.as_user('00000000-0000-0000-0000-0000000006b1');
select public.sign_sheet((select id from sh), 'referee_1', 'data:image/png;base64,iVBORw0KGgo=');
select pg_temp.check((select count(*) from sheet_signatures where sheet_id = (select id from sh)) = 2, 'two lines signed');
-- renaming a line removes its signature only
select public.set_sheet_official_name((select id from sh), 'referee_1', 'Alt Nume');
select pg_temp.check((select array_agg(role) from sheet_signatures where sheet_id = (select id from sh)) = array['scorer'], 'rename removes that signature');
-- outsiders
select pg_temp.as_user('00000000-0000-0000-0000-0000000006b3');
select pg_temp.expect_fail($q$select public.set_sheet_official_name((select id from sh), 'scorer', 'X')$q$, 'SR5 referee types names');
select pg_temp.check(public.sheet_sign_roles((select id from sh)) = '{}', 'SR5 referee signs nothing');

-- a group of SR5 played at an SR6 club: the host club's region decides
reset role;
create temp table mx as select gen_random_uuid() as grp, gen_random_uuid() as game;
grant select on mx to authenticated;
insert into groups (id, tournament_id, name, region)
  select grp, (select id from tournaments limit 1), 'Grupa mixta', 'SR5' from mx;
insert into gyms (name, city) values ('Sala test mixta', 'Targu Mures') on conflict do nothing;
insert into hosting_proposals (group_id, team_id, gym_id, start_date, conditions_text, status)
  select grp, (select ubt from g), (select id from gyms where name = 'Sala test mixta'), current_date, 'x', 'confirmed' from mx;
insert into group_teams (group_id, team_id) select grp, (select ubt from g) from mx;
insert into group_teams (group_id, team_id) select grp, (select bes from g) from mx;
insert into games (id, group_id, home_team_id, away_team_id, starts_at)
  select game, grp, (select bes from g), (select ubt from g), now() from mx;
set local role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000006b1');
select pg_temp.check(public.game_officials_region((select game from mx)) = 'SR6', 'mixed game: host region');
select pg_temp.check(public.is_game_official((select game from mx)), 'SR6 referee keeps SR5 group game hosted in SR6');
select pg_temp.as_user('00000000-0000-0000-0000-0000000006b3');
select pg_temp.check(not public.is_game_official((select game from mx)), 'SR5 referee not SR5 group game hosted in SR6');

-- a region with nominations: names cannot be typed on its sheets
reset role;
update public.region_settings set nominations = true where region = 'SR6';
set local role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000006b1');
select pg_temp.check(not public.is_game_official((select sr6 from g)), 'nominations back on: only nominated');

select 'region without nominations ok';
rollback;
