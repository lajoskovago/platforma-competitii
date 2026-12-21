-- Scoresheet signatures: who may sign when, and changes after signing remove them. Rolled back.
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
 ('00000000-0000-0000-0000-0000000005a1','coach.home@sig.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000005a2','coach.away@sig.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000005a3','scorer@sig.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000005a4','ref1@sig.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000005a5','other@sig.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated');
update profiles set full_name = 'Antrenor Gazde' where id = '00000000-0000-0000-0000-0000000005a1';
update profiles set full_name = 'Scorer Test', is_table_official = true, region = 'SR6' where id = '00000000-0000-0000-0000-0000000005a3';
update profiles set full_name = 'Arbitru Unu', is_referee = true, region = 'SR6' where id = '00000000-0000-0000-0000-0000000005a4';
update profiles set is_referee = true, region = 'SR6' where id = '00000000-0000-0000-0000-0000000005a5';

create temp table g as
  select gen_random_uuid() as id,
         (select id from teams where name = 'U-BT Gri' and category_id = (select id from categories where code = 'U10M')) as ubt,
         (select id from teams where name = 'BeSport Basketball' and category_id = (select id from categories where code = 'U10M')) as bes;
grant select on g to authenticated;
insert into team_coaches (team_id, user_id) select ubt, '00000000-0000-0000-0000-0000000005a1' from g;
insert into team_coaches (team_id, user_id) select bes, '00000000-0000-0000-0000-0000000005a2' from g;
insert into games (id, competition, category_id, region, home_team_id, away_team_id, starts_at)
  select id, 'friendly', (select id from categories where code = 'U10M'), 'SR6', ubt, bes, now() from g;
insert into game_officials (game_id, position, user_id, status) select id, 'scorer', '00000000-0000-0000-0000-0000000005a3', 'accepted' from g;
insert into game_officials (game_id, position, user_id, status) select id, 'referee_1', '00000000-0000-0000-0000-0000000005a4', 'pending' from g;

set local role authenticated;
create temp table img as select 'data:image/png;base64,iVBORw0KGgo=' as v;
grant select on img to authenticated;

select pg_temp.as_user('00000000-0000-0000-0000-0000000005a3');
create temp table sh as select public.open_scoresheet((select id from g), 10) as id;
grant select on sh to authenticated;
select public.sheet_quick_add((select id from sh), 'home', 'Ana', 'Gazda', '7');
select public.sheet_quick_add((select id from sh), 'away', 'Ion', 'Oaspete', '4');

-- live: each coach signs only their own team; officials cannot sign yet
select pg_temp.as_user('00000000-0000-0000-0000-0000000005a1');
select pg_temp.check(public.sheet_sign_roles((select id from sh)) = array['coach_home'], 'home coach roles');
select public.sign_sheet((select id from sh), 'coach_home', (select v from img));
select pg_temp.expect_fail($q$select public.sign_sheet((select id from sh), 'coach_away', (select v from img))$q$, 'home coach signs for away');
select pg_temp.as_user('00000000-0000-0000-0000-0000000005a2');
select public.sign_sheet((select id from sh), 'coach_away', (select v from img));
select pg_temp.as_user('00000000-0000-0000-0000-0000000005a3');
select pg_temp.expect_fail($q$select public.sign_sheet((select id from sh), 'scorer', (select v from img))$q$, 'scorer signs before the end');
-- the scorer's phone can take both coaches' signatures
select pg_temp.check(public.sheet_sign_roles((select id from sh)) = array['coach_home', 'coach_away', 'doctor'], 'keeper phone: coach and doctor lines');
select pg_temp.check((select name from sheet_signatures where sheet_id = (select id from sh) and role = 'coach_home') = 'Antrenor Gazde', 'name from profile');
select pg_temp.expect_fail($q$insert into sheet_signatures (sheet_id, role, name, image) select id, 'scorer', 'x', (select v from img) from sh$q$, 'direct insert');

-- marking a player in (scoring) keeps the coach signatures; a list change removes that team's one
insert into sheet_events (id, sheet_id, period, side, sheet_player_id, kind, points)
  select gen_random_uuid(), (select id from sh), 1, 'home', (select id from sheet_players where sheet_id = (select id from sh) and side = 'home'), 'score', 2;
select pg_temp.check((select count(*) from sheet_signatures where sheet_id = (select id from sh)) = 2, 'scoring keeps coach signatures');
update sheet_players set jersey_number = '9' where sheet_id = (select id from sh) and side = 'away';
select pg_temp.check(not exists (select 1 from sheet_signatures where sheet_id = (select id from sh) and role = 'coach_away'), 'away list change removes away coach');
select pg_temp.check(exists (select 1 from sheet_signatures where sheet_id = (select id from sh) and role = 'coach_home'), 'home coach kept');

-- ended: officials sign their own position (pending nomination counts), or any nominated line on the
-- keeper's phone; coaches no longer
select public.end_scoresheet((select id from sh));
select pg_temp.check(public.sheet_sign_roles((select id from sh)) @> array['scorer', 'referee_1']
                     and cardinality(public.sheet_sign_roles((select id from sh))) = 3, 'nominated lines + doctor after end');
select public.sign_sheet((select id from sh), 'scorer', (select v from img));
select public.sign_sheet((select id from sh), 'referee_1', (select v from img));
select pg_temp.check((select name <> 'Fără nume' and user_id = '00000000-0000-0000-0000-0000000005a3'
                        from sheet_signatures where sheet_id = (select id from sh) and role = 'referee_1')
                     and (select name from sheet_signatures where sheet_id = (select id from sh) and role = 'referee_1')
                         = 'Arbitru Unu',
                     'referee line signed on the scorer phone: referee name, scorer account');
select pg_temp.expect_fail($q$select public.sign_sheet((select id from sh), 'shot_clock', (select v from img))$q$, 'line nobody is nominated to');
select pg_temp.as_user('00000000-0000-0000-0000-0000000005a4');
select public.sign_sheet((select id from sh), 'referee_1', (select v from img));
select pg_temp.as_user('00000000-0000-0000-0000-0000000005a1');
select pg_temp.check(public.sheet_sign_roles((select id from sh)) = '{}', 'coach cannot sign after the end');
select pg_temp.check((select count(*) from sheet_signatures where sheet_id = (select id from sh)) = 3, 'coach sees signatures');
select pg_temp.as_user('00000000-0000-0000-0000-0000000005a5');
-- a referee not on this game may look at the sheet (since 2026-12-29) but signs nothing
select pg_temp.check((select count(*) from sheet_signatures where sheet_id = (select id from sh)) = 3, 'other referee sees signatures');
select pg_temp.check(public.sheet_sign_roles((select id from sh)) = '{}', 'other referee cannot sign');
select pg_temp.check(public.sheet_sign_roles((select id from sh)) = '{}', 'outsider signs nothing');

-- a correction after the end removes the officials' signatures, keeps the coach's
select pg_temp.as_user('00000000-0000-0000-0000-0000000005a3');
delete from sheet_events where sheet_id = (select id from sh);
select pg_temp.check((select array_agg(role) from sheet_signatures where sheet_id = (select id from sh)) = array['coach_home'], 'correction removes officials');

-- withdraw: one's own; the keepers of the sheet any; others none
select public.sign_sheet((select id from sh), 'scorer', (select v from img));
select pg_temp.as_user('00000000-0000-0000-0000-0000000005a1');
select public.unsign_sheet((select id from sh), 'scorer');
select pg_temp.check(exists (select 1 from sheet_signatures where sheet_id = (select id from sh) and role = 'scorer'), 'cannot withdraw another signature');
select pg_temp.as_user('00000000-0000-0000-0000-0000000005a3');
select public.unsign_sheet((select id from sh), 'scorer');
select pg_temp.check(not exists (select 1 from sheet_signatures where sheet_id = (select id from sh) and role = 'scorer'), 'withdraw own');

-- doctor: stamp and signature on the keeper's phone, kept through corrections
select pg_temp.as_user('00000000-0000-0000-0000-0000000005a3');
select public.set_sheet_doctor((select id from sh), 'Dr. Pop Ana');
select public.set_sheet_doctor_stamp((select id from sh), (select v from img));
select pg_temp.check('doctor' = any (public.sheet_sign_roles((select id from sh))), 'keeper takes the doctor line');
select public.sign_sheet((select id from sh), 'doctor', (select v from img));
select pg_temp.check((select name from sheet_signatures where sheet_id = (select id from sh) and role = 'doctor') = 'Dr. Pop Ana', 'doctor name');
insert into sheet_events (id, sheet_id, period, side, sheet_player_id, kind, points)
  select gen_random_uuid(), (select id from sh), 1, 'home', (select id from sheet_players where sheet_id = (select id from sh) and side = 'home'), 'score', 2;
select pg_temp.check(exists (select 1 from sheet_signatures where sheet_id = (select id from sh) and role = 'doctor'), 'correction keeps the doctor');
select pg_temp.as_user('00000000-0000-0000-0000-0000000005a1');
select pg_temp.check(not ('doctor' = any (public.sheet_sign_roles((select id from sh)))), 'coach cannot sign for the doctor');
select pg_temp.expect_fail($q$select public.set_sheet_doctor_stamp((select id from sh), null)$q$, 'coach removes the stamp');

-- practice sheet after the end: every line and the doctor, on the keeper's phone (once failed with an error)
select pg_temp.as_user('00000000-0000-0000-0000-0000000005a3');
create temp table pr as select public.create_practice_sheet() as id;
grant select on pr to authenticated;
reset role;
update scoresheets set status = 'ended', ended_at = now() where id = (select id from pr);
set local role authenticated;
select pg_temp.check(cardinality(public.sheet_sign_roles((select id from pr))) = 8
                     and 'doctor' = any (public.sheet_sign_roles((select id from pr))), 'ended practice: all lines + doctor');
select public.sign_sheet((select id from pr), 'doctor', (select v from img));

select 'sheet signatures ok';
rollback;
