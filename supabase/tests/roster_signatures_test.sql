-- Coaches confirm and sign their game list before the game; then it is locked for them. Rolled back.
begin;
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
 ('00000000-0000-0000-0000-0000000006a1','coach.home@rs.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000006a2','coach.away@rs.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000006a3','scorer@rs.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated');
update profiles set full_name = 'Antrenor Gazde' where id = '00000000-0000-0000-0000-0000000006a1';
update profiles set full_name = 'Scorer Test', is_table_official = true, region = 'SR6' where id = '00000000-0000-0000-0000-0000000006a3';

create temp table g as
  select gen_random_uuid() as id,
         (select id from teams where name = 'U-BT Gri' and category_id = (select id from categories where code = 'U10M')) as ubt,
         (select id from teams where name = 'BeSport Basketball' and category_id = (select id from categories where code = 'U10M')) as bes;
grant select on g to authenticated;
insert into team_coaches (team_id, user_id) select ubt, '00000000-0000-0000-0000-0000000006a1' from g;
insert into team_coaches (team_id, user_id) select bes, '00000000-0000-0000-0000-0000000006a2' from g;
insert into games (id, competition, category_id, region, home_team_id, away_team_id, starts_at)
  select id, 'friendly', (select id from categories where code = 'U10M'), 'SR6', ubt, bes, now() from g;
insert into game_officials (game_id, position, user_id, status) select id, 'scorer', '00000000-0000-0000-0000-0000000006a3', 'accepted' from g;

-- six players of the home club on the home team
create temp table pl as
  select gen_random_uuid() as id, n from generate_series(1, 6) n;
grant select on pl to authenticated;
insert into players (id, club_id, first_name, last_name)
  select pl.id, (select club_id from teams where id = (select ubt from g)), 'Jucator', 'Nr' || n from pl;
create temp table js as
  select jsonb_agg(jsonb_build_object('player_id', id, 'jersey_number', (n + 3)::text, 'is_captain', n = 1, 'is_starter', n <= 5)) as five,
         jsonb_agg(jsonb_build_object('player_id', id, 'jersey_number', (n + 3)::text, 'is_captain', n = 1, 'is_starter', n <= 4)) as four
    from pl;
grant select on js to authenticated;
create temp table img as select 'data:image/png;base64,iVBORw0KGgo=' as v;
grant select on img to authenticated;

set local role authenticated;

-- coach saves a list with 4 starters: cannot sign yet
select pg_temp.as_user('00000000-0000-0000-0000-0000000006a1');
select public.save_game_roster((select id from g), (select ubt from g), (select four from js), 'Antrenor Gazde', '');
select pg_temp.expect_fail($q$select public.sign_game_roster((select id from g), (select ubt from g), (select v from img))$q$, 'sign with 4 starters');
-- 5 starters: signs; the other coach cannot sign for this team
select public.save_game_roster((select id from g), (select ubt from g), (select five from js), 'Antrenor Gazde', '');
select pg_temp.as_user('00000000-0000-0000-0000-0000000006a2');
select pg_temp.expect_fail($q$select public.sign_game_roster((select id from g), (select ubt from g), (select v from img))$q$, 'away coach signs home list');
select pg_temp.as_user('00000000-0000-0000-0000-0000000006a1');
select public.sign_game_roster((select id from g), (select ubt from g), (select v from img));
select pg_temp.check(public.roster_signed((select id from g), (select ubt from g)), 'list signed');

-- signed: the coach can no longer change it (save or quick add)
select pg_temp.check(not public.can_edit_roster((select id from g), (select ubt from g)), 'coach cannot edit after signing');
select pg_temp.expect_fail($q$select public.save_game_roster((select id from g), (select ubt from g), (select four from js), 'Antrenor Gazde', '')$q$, 'coach saves after signing');
select pg_temp.expect_fail($q$select public.roster_quick_add((select id from g), (select ubt from g), 'Nou', 'Jucator', '55')$q$, 'coach quick-adds after signing');

-- the scorer can still change it; then the signature no longer counts and the coach may edit / sign again
select pg_temp.as_user('00000000-0000-0000-0000-0000000006a3');
select pg_temp.check(public.can_edit_roster((select id from g), (select ubt from g)), 'scorer can edit');
select public.save_game_roster((select id from g), (select ubt from g), (select four from js), 'Antrenor Gazde', '');
set constraints all immediate; -- what happens when the official's save commits
select pg_temp.check(not public.roster_signed((select id from g), (select ubt from g)), 'change by official voids the signature');
select pg_temp.check(not exists (select 1 from game_roster_signatures where game_id = (select id from g)), 'old signature removed');
set constraints all deferred;
select pg_temp.as_user('00000000-0000-0000-0000-0000000006a1');
select pg_temp.check(public.can_edit_roster((select id from g), (select ubt from g)), 'coach can edit again');
select public.save_game_roster((select id from g), (select ubt from g), (select five from js), 'Antrenor Gazde', '');
select public.sign_game_roster((select id from g), (select ubt from g), (select v from img));
-- an official saves the very same list: the signature stays
select pg_temp.as_user('00000000-0000-0000-0000-0000000006a3');
select public.save_game_roster((select id from g), (select ubt from g), (select five from js), 'Antrenor Gazde', '');
set constraints all immediate;
set constraints all deferred;
select pg_temp.check(public.roster_signed((select id from g), (select ubt from g)), 'same list saved again keeps the signature');

-- the game starts: the valid signature is on the sheet's home coach line; nothing for the away team
select pg_temp.as_user('00000000-0000-0000-0000-0000000006a3');
create temp table sh as select public.open_scoresheet((select id from g), 10) as id;
select pg_temp.check((select name from sheet_signatures where sheet_id = (select id from sh) and role = 'coach_home') = 'Antrenor Gazde', 'signature copied to the sheet');
select pg_temp.check(not exists (select 1 from sheet_signatures where sheet_id = (select id from sh) and role = 'coach_away'), 'no away signature');

-- after the start the coach signs on the sheet, not on the list
select pg_temp.as_user('00000000-0000-0000-0000-0000000006a2');
select pg_temp.expect_fail($q$select public.sign_game_roster((select id from g), (select bes from g), (select v from img))$q$, 'list signature after the start');
rollback;
