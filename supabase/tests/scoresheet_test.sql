-- Digital scoresheet: opening, rights, quick-added players, ending, practice sheets. Rolled back.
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
 ('00000000-0000-0000-0000-0000000000f1','coach.s@t.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000000f2','admin.s@t.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000000f3','scorer.s@t.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000000f4','other.off@t.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated');
update profiles set role = 'master_admin' where id = '00000000-0000-0000-0000-0000000000f2';
update profiles set is_table_official = true, region = 'SR6'
 where id in ('00000000-0000-0000-0000-0000000000f3', '00000000-0000-0000-0000-0000000000f4');
create temp table g as
  select gen_random_uuid() as id,
         (select id from teams where name = 'U-BT Gri' and category_id = (select id from categories where code = 'U10M')) as ubt,
         (select id from teams where name = 'BeSport Basketball' and category_id = (select id from categories where code = 'U10M')) as bes;
grant select on g to authenticated;
insert into team_coaches (team_id, user_id) select ubt, '00000000-0000-0000-0000-0000000000f1' from g;
insert into games (id, competition, category_id, region, home_team_id, away_team_id, starts_at)
  select id, 'national', (select id from categories where code = 'U10M'), 'SR6', ubt, bes, now() from g;
insert into game_officials (game_id, position, user_id, status) select id, 'scorer', '00000000-0000-0000-0000-0000000000f3', 'accepted' from g;

set local role authenticated;

-- coach: list with a quick-added player (no birth date, no licence yet)
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1');
select public.roster_quick_add((select id from g), (select ubt from g), 'Rapid', 'Jucător', '8');
select pg_temp.check((select licence is null and birth_date is null and gender = 'M' from players where last_name = 'Jucător'), 'quick player without licence');
select pg_temp.expect_fail($q$select public.open_scoresheet((select id from g), 8)$q$, 'coach opens the sheet');

-- scorer opens: list copied, coaches locked out, second open returns the same sheet
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f3');
create temp table sh as select public.open_scoresheet((select id from g), 8) as id;
select pg_temp.check((select count(*) from sheet_players where sheet_id = (select id from sh)) = 1, 'roster copied');
select pg_temp.check((select public.open_scoresheet((select id from g), 8)) = (select id from sh), 'open twice = same sheet');
select pg_temp.check((select scoresheet_started_at is not null from games where id = (select id from g)), 'game marked started');
select public.sheet_quick_add((select id from sh), 'away', 'Ion', 'Oaspete', '4');
select pg_temp.check((select count(*) from players where last_name = 'Oaspete' and club_id = (select club_id from teams where id = (select bes from g))) = 1,
  'sheet quick add creates the club player');

create temp table pl as
  select (select id from sheet_players where sheet_id = (select id from sh) and side = 'home') as home,
         (select id from sheet_players where sheet_id = (select id from sh) and side = 'away') as away;
grant select on pl, sh to authenticated;
insert into sheet_events (id, sheet_id, period, side, sheet_player_id, kind, points)
  select gen_random_uuid(), (select id from sh), 1, 'home', home, 'score', 2 from pl;
select pg_temp.expect_fail($q$insert into sheet_events (id, sheet_id, period, side, sheet_player_id, kind, points)
  select gen_random_uuid(), (select id from sh), 1, 'home', away, 'score', 2 from pl$q$, 'player of the other team');
select pg_temp.expect_fail($q$insert into sheet_events (id, sheet_id, period, side, kind, foul)
  select gen_random_uuid(), (select id from sh), 1, 'home', 'foul', 'P'$q$, 'player foul without player');
-- the same id sent twice (resend after lost signal) is ignored
create temp table ev as select gen_random_uuid() as id;
grant select on ev to authenticated;
insert into sheet_events (id, sheet_id, period, side, sheet_player_id, kind, points) select ev.id, (select id from sh), 1, 'away', pl.away, 'score', 2 from ev, pl;
insert into sheet_events (id, sheet_id, period, side, sheet_player_id, kind, points) select ev.id, (select id from sh), 1, 'away', pl.away, 'score', 2 from ev, pl
  on conflict (id) do nothing;
select pg_temp.check((select entered_period = 1 from sheet_players where id = (select away from pl)), 'first action marks player in');
select pg_temp.check((select period_minutes = 8 from scoresheets where id = (select id from sh)), 'quarter length');
insert into sheet_events (id, sheet_id, period, side, kind, minute) select gen_random_uuid(), (select id from sh), 2, 'away', 'timeout', 7;
select pg_temp.expect_fail($q$select public.end_scoresheet((select id from sh))$q$, 'end on a tie');
insert into sheet_events (id, sheet_id, period, side, sheet_player_id, kind, points)
  select gen_random_uuid(), (select id from sh), 4, 'home', home, 'score', 3 from pl;

-- other people
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1');
select pg_temp.check((select count(*) from scoresheets where id = (select id from sh)) = 1, 'coach follows the sheet');
select pg_temp.check((select count(*) from sheet_events where sheet_id = (select id from sh)) = 4, 'coach sees the actions');
select pg_temp.expect_fail($q$insert into sheet_events (id, sheet_id, period, side, kind) select gen_random_uuid(), (select id from sh), 1, 'home', 'timeout'$q$, 'coach records');
select pg_temp.expect_fail($q$select public.save_game_roster((select id from g), (select ubt from g), '[]'::jsonb, null, null)$q$, 'coach list locked');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f4');
-- since 2026-12-29 every referee / table official may follow any sheet (read only)
select pg_temp.check((select count(*) from sheet_events where sheet_id = (select id from sh)) = 4, 'any official can follow the sheet');
select pg_temp.expect_fail($q$insert into sheet_events (id, sheet_id, period, side, kind) select gen_random_uuid(), (select id from sh), 1, 'home', 'timeout'$q$, 'official of another game cannot record');

-- end: result saved on the game
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f3');
select public.end_scoresheet((select id from sh));
select pg_temp.check((select status = 'played' and home_score = 5 and away_score = 2 from games where id = (select id from g)), 'result saved');

-- the club completes the birth date: the licence appears
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f2');
update players set birth_date = '2016-04-04' where last_name = 'Jucător';
select pg_temp.check((select licence ~ '^2016-[0-9]{5}$' from players where last_name = 'Jucător'), 'licence once birth date known');

-- officials correct the starting five on a practice sheet: max 5, the entry mark follows the actions
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f4');
create temp table pr0 as select public.create_practice_sheet() as id;
grant select on pr0 to authenticated;
select pg_temp.expect_fail($q$update sheet_players set is_starter = true where sheet_id = (select id from pr0) and side = 'home' and jersey_number = '9'$q$, 'sixth starter');
insert into sheet_events (id, sheet_id, period, side, sheet_player_id, kind, points)
  select gen_random_uuid(), (select id from pr0), 2, 'home', id, 'score', 2 from sheet_players where sheet_id = (select id from pr0) and side = 'home' and jersey_number = '8';
update sheet_players set is_starter = false where sheet_id = (select id from pr0) and side = 'home' and jersey_number in ('7', '8');
select pg_temp.check((select entered_period is null from sheet_players where sheet_id = (select id from pr0) and side = 'home' and jersey_number = '7'), 'removed starter without actions: not in');
select pg_temp.check((select entered_period = 2 from sheet_players where sheet_id = (select id from pr0) and side = 'home' and jersey_number = '8'), 'removed starter with actions: in from that period');
update sheet_players set is_starter = true where sheet_id = (select id from pr0) and side = 'home' and jersey_number = '9';
select pg_temp.check((select count(*) from sheet_players where sheet_id = (select id from pr0) and side = 'home' and is_starter) = 4, 'starters corrected');

-- practice sheets: officials only, shared between officials
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1');
select pg_temp.expect_fail($q$select public.create_practice_sheet()$q$, 'coach creates practice sheet');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f4');
create temp table pr as select public.create_practice_sheet() as id;
grant select on pr to authenticated;
select pg_temp.check((select count(*) from sheet_players where sheet_id = (select id from pr)) = 20, 'practice players');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f3');
insert into sheet_events (id, sheet_id, period, side, kind) select gen_random_uuid(), id, 1, 'home', 'timeout' from pr;
select pg_temp.check((select count(*) from sheet_events where sheet_id = (select id from pr)) = 1, 'another official joins the practice');
delete from scoresheets where id = (select id from pr);
select pg_temp.check((select count(*) from scoresheets where id = (select id from pr)) = 1, 'only the creator deletes a practice sheet');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f4');
delete from scoresheets where id = (select id from pr);
select pg_temp.check((select count(*) from scoresheets where id = (select id from pr)) = 0, 'creator deletes');

select 'ALL SCORESHEET TESTS PASSED' as result;
rollback;
