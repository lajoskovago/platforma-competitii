-- Coach documents: who may see and write them. Transaction, rolled back.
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

-- c1 coach of U-BT Gri U10M; m1 manager of U-BT; r1 referee of a game U-BT vs BeSport; r2 other referee; c2 BeSport coach
insert into auth.users (id, email, instance_id, aud, role) values
 ('00000000-0000-0000-0000-0000000000c1','c1.doc@t.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000000c2','c2.doc@t.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000000d1','m1.doc@t.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000000d2','r1.doc@t.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000000d3','r2.doc@t.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated');
update profiles set is_referee = true, region = 'SR6' where id in ('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000d3');
create temp table t as
  select (select id from teams where name = 'U-BT Gri' and category_id = (select id from categories where code = 'U10M')) as ubt,
         (select id from teams where name = 'BeSport Basketball' and category_id = (select id from categories where code = 'U10M')) as bes;
insert into team_coaches (team_id, user_id) select ubt, '00000000-0000-0000-0000-0000000000c1' from t;
insert into team_coaches (team_id, user_id) select bes, '00000000-0000-0000-0000-0000000000c2' from t;
insert into club_managers (club_id, user_id) select club_id, '00000000-0000-0000-0000-0000000000d1' from teams where id = (select ubt from t);
insert into games (id, competition, category_id, region, home_team_id, away_team_id, starts_at)
  select '00000000-0000-0000-0000-00000000ea01', 'national', (select id from categories where code = 'U10M'), 'SR6', ubt, bes, now() from t;
insert into game_officials (game_id, position, user_id, status)
  values ('00000000-0000-0000-0000-00000000ea01', 'referee_1', '00000000-0000-0000-0000-0000000000d2', 'accepted');

set local role authenticated;
-- the coach writes their licence
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
insert into coach_documents (user_id, kind, number, valid_until) values ('00000000-0000-0000-0000-0000000000c1', 'licence', 'A-123', '2027-06-30');
select pg_temp.expect_fail($q$insert into coach_documents (user_id, kind, valid_until) values ('00000000-0000-0000-0000-0000000000c1', 'card', '2027-01-01')$q$, 'carnet has no date');
select pg_temp.expect_fail($q$insert into coach_document_files (user_id, kind, path, mime, size) values ('00000000-0000-0000-0000-0000000000c1', 'licence', 'x', 'image/jpeg', 1)$q$, 'files only through the server');
-- another coach cannot write someone else's documents
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c2');
select pg_temp.expect_fail($q$insert into coach_documents (user_id, kind) values ('00000000-0000-0000-0000-0000000000c1', 'card')$q$, 'write for another coach');
select pg_temp.check(not can_view_coach_documents('00000000-0000-0000-0000-0000000000c1'), 'opponent coach does not see');
select pg_temp.check((select count(*) from coach_documents where user_id = '00000000-0000-0000-0000-0000000000c1') = 0, 'opponent coach reads nothing');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d1');
select pg_temp.check(can_view_coach_documents('00000000-0000-0000-0000-0000000000c1'), 'club manager sees');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d2');
select pg_temp.check(can_view_coach_documents('00000000-0000-0000-0000-0000000000c1'), 'referee of the game sees');
select pg_temp.check((select number from coach_documents where user_id = '00000000-0000-0000-0000-0000000000c1') = 'A-123', 'referee reads the licence');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d3');
select pg_temp.check(not can_view_coach_documents('00000000-0000-0000-0000-0000000000c1'), 'other referee does not see');

-- at most 4 files per document (server inserts as service role)
reset role;
insert into coach_document_files (user_id, kind, path, mime, size)
  select '00000000-0000-0000-0000-0000000000c1', 'licence', 'p' || i, 'image/jpeg', 1 from generate_series(1, 4) i;
select pg_temp.expect_fail($q$insert into coach_document_files (user_id, kind, path, mime, size) values ('00000000-0000-0000-0000-0000000000c1', 'licence', 'p5', 'image/jpeg', 1)$q$, 'fifth file');

select 'coach_documents tests passed';
rollback;
