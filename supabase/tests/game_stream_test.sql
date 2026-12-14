-- Live stream link: who may set it, validation, public visibility. Rolled back.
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

insert into auth.users (id, email, instance_id, aud, role) values
 ('00000000-0000-0000-0000-0000000000c1','coach.stream@t.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000000c2','other.stream@t.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated');
create temp table g as
  select gen_random_uuid() as id,
         (select id from teams where name = 'U-BT Gri' and category_id = (select id from categories where code = 'U10M')) as ubt,
         (select id from teams where name = 'BeSport Basketball' and category_id = (select id from categories where code = 'U10M')) as bes,
         (select t.id from teams t join categories c on c.id = t.category_id
           where c.code = 'U12M' and t.club_id not in (select club_id from teams where name in ('U-BT Gri', 'BeSport Basketball'))
           limit 1) as other;
grant select on g to authenticated, anon;
insert into games (id, competition, category_id, region, home_team_id, away_team_id, starts_at)
  select id, 'national', (select id from categories where code = 'U10M'), 'SR6', ubt, bes, now() + interval '1 day' from g;
insert into team_coaches (team_id, user_id) select ubt, '00000000-0000-0000-0000-0000000000c1' from g;
insert into team_coaches (team_id, user_id) select other, '00000000-0000-0000-0000-0000000000c2' from g;

set local role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
select set_game_stream((select id from g), 'https://www.youtube.com/live/abcdefghijk');
select pg_temp.expect_fail($q$select set_game_stream((select id from g), 'http://insecure.example/x')$q$, 'only https links');
select pg_temp.expect_fail($q$select set_game_stream((select id from g), 'https://a b')$q$, 'no spaces');

select pg_temp.as_user('00000000-0000-0000-0000-0000000000c2');
select pg_temp.expect_fail($q$select set_game_stream((select id from g), 'https://www.youtube.com/live/zzzzzzzzzzz')$q$, 'coach of another club');

reset role;
set local role anon;
select pg_temp.check((select stream_url from public_games where id = (select id from g)) = 'https://www.youtube.com/live/abcdefghijk',
                     'public sees the link');
select pg_temp.expect_fail($q$select set_game_stream((select id from g), '')$q$, 'anonymous visitor');

reset role;
set local role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
select set_game_stream((select id from g), '  ');
reset role;
select pg_temp.check((select stream_url from games where id = (select id from g)) is null, 'empty link removes it');

select 'game_stream_test: OK';
rollback;
