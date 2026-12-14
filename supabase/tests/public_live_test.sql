-- Public live score: real games only, short names, quarters, feed. Rolled back.
begin;
create or replace function pg_temp.check(cond boolean, label text) returns void language plpgsql as $$
begin if not coalesce(cond, false) then raise exception 'FAIL: %', label; end if; end $$;

create temp table g as
  select gen_random_uuid() as id, gen_random_uuid() as sheet, gen_random_uuid() as practice,
         gen_random_uuid() as p1, gen_random_uuid() as p2,
         (select id from teams where name = 'U-BT Gri' and category_id = (select id from categories where code = 'U10M')) as ubt,
         (select id from teams where name = 'BeSport Basketball' and category_id = (select id from categories where code = 'U10M')) as bes;
grant select on g to anon;
insert into games (id, competition, category_id, region, home_team_id, away_team_id, starts_at)
  select id, 'national', (select id from categories where code = 'U10M'), 'SR6', ubt, bes, now() from g;
insert into players (id, first_name, last_name, gender, club_id)
  select p1, 'Andrei', 'Popescu', 'M', (select club_id from teams where id = ubt) from g;
insert into scoresheets (id, game_id, home_name, away_name, period, status) select sheet, id, 'A', 'B', 2, 'live' from g;
insert into scoresheets (id, is_practice, home_name, away_name) select practice, true, 'X', 'Y' from g;
insert into sheet_players (id, sheet_id, side, jersey_number, name, player_id) select p1, sheet, 'home', '7', 'Popescu Andrei', p1 from g;
insert into sheet_players (id, sheet_id, side, jersey_number, name) select p2, sheet, 'away', '9', 'Ionescu Mihai Vlad' from g;
insert into sheet_events (id, sheet_id, period, side, sheet_player_id, kind, points)
  select gen_random_uuid(), sheet, 1, 'home', p1, 'score', 2 from g union all
  select gen_random_uuid(), sheet, 1, 'away', p2, 'score', 3 from g union all
  select gen_random_uuid(), sheet, 2, 'home', p1, 'score', 1 from g;
insert into sheet_events (id, sheet_id, period, side, sheet_player_id, kind, foul)
  select gen_random_uuid(), sheet, 2, 'away', p2, 'foul', 'P' from g;

set local role anon;
select pg_temp.check((select count(*) from public_live_games() where game_id = (select id from g)) = 1, 'live game listed');
select pg_temp.check((select home_points = 3 and away_points = 3 and away_fouls = 1 and period = 2
                        from public_live_games() where game_id = (select id from g)), 'live score and fouls');
select pg_temp.check((select (public_game_live((select id from g)) -> 'quarters' -> 0 ->> 'home')::int = 2), 'quarter 1');
select pg_temp.check(exists (select 1 from jsonb_array_elements(public_game_live((select id from g)) -> 'feed') f where f ->> 'name' = 'A. Popescu' and f ->> 'nr' = '7'), 'short name from player');
select pg_temp.check(exists (select 1 from jsonb_array_elements(public_game_live((select id from g)) -> 'feed') f where f ->> 'name' = 'M. Ionescu'), 'short name typed');
select pg_temp.check(not exists (select 1 from jsonb_array_elements(public_game_live((select id from g)) -> 'feed') f where f ->> 'kind' = 'foul'), 'no fouls in the feed');
select pg_temp.check(public_game_live(gen_random_uuid()) is null, 'no sheet: null');
select pg_temp.check(not exists (select 1 from public_live_games() g2 join scoresheets s on s.game_id = g2.game_id where s.is_practice), 'no practice');
-- anon cannot read the sheet tables themselves
select pg_temp.check((select count(*) from sheet_players) = 0, 'anon reads no sheet players');

-- box score: points by player, baskets by value, personal fouls
select pg_temp.check((select (x ->> 'points')::int = 3 and (x ->> 'p2')::int = 1 and (x ->> 'p1')::int = 1 and (x ->> 'fouls')::int = 0
                        from jsonb_array_elements(public_game_live((select id from g)) -> 'players') x where x ->> 'name' = 'A. Popescu'), 'box score home');
select pg_temp.check((select (x ->> 'points')::int = 3 and (x ->> 'p3')::int = 1 and (x ->> 'fouls')::int = 1
                        from jsonb_array_elements(public_game_live((select id from g)) -> 'players') x where x ->> 'name' = 'M. Ionescu'), 'box score away');

-- result entered by hand while the sheet was left "live": not live any more, the page ignores the sheet
reset role;
update games set status = 'played', home_score = 65, away_score = 7 where id = (select id from g);
set local role anon;
select pg_temp.check(not exists (select 1 from public_live_games() where game_id = (select id from g)), 'manual result: not live');
select pg_temp.check(public_game_live((select id from g)) is null, 'manual result: sheet ignored');

-- a sheet opened and left alone for more than 6 hours is not live
reset role;
update games set status = 'scheduled', home_score = null, away_score = null where id = (select id from g);
set local session_replication_role = replica; -- keep the old timestamps (no touch triggers)
update sheet_events set updated_at = now() - interval '7 hours' where sheet_id = (select sheet from g);
set local session_replication_role = origin;
set local role anon;
select pg_temp.check(not exists (select 1 from public_live_games() where game_id = (select id from g)), 'abandoned sheet: not live');

select 'public live ok';
rollback;
