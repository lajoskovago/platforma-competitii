-- Coach helpers: shirt numbers remembered from lists; agreement links only for the club. Rolled back.
begin;
create or replace function pg_temp.as_user(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role','authenticated')::text, true);
$$;
create or replace function pg_temp.check(cond boolean, label text) returns void language plpgsql as $$
begin if not coalesce(cond, false) then raise exception 'FAIL: %', label; end if; end $$;

insert into auth.users (id, email, instance_id, aud, role) values
 ('00000000-0000-0000-0000-000000000ca1','coach@ch.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated'),
 ('00000000-0000-0000-0000-000000000ca2','other@ch.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated');
create temp table g as
  select gen_random_uuid() as id, gen_random_uuid() as player,
         (select id from teams where name = 'U-BT Gri' and category_id = (select id from categories where code = 'U10M')) as ubt,
         (select id from teams where name = 'BeSport Basketball' and category_id = (select id from categories where code = 'U10M')) as bes;
grant select on g to authenticated;
insert into team_coaches (team_id, user_id) select ubt, '00000000-0000-0000-0000-000000000ca1' from g;
insert into players (id, club_id, first_name, last_name, jersey_number)
  select player, (select club_id from teams where id = ubt), 'Test', 'Jucator', '4' from g;
insert into games (id, competition, category_id, region, home_team_id, away_team_id, starts_at)
  select id, 'friendly', (select id from categories where code = 'U10M'), 'SR5', ubt, bes, now() + interval '2 days' from g;
insert into game_rosters (game_id, team_id, player_id, jersey_number) select id, ubt, player, '23' from g;
select pg_temp.check((select jersey_number = '23' from players where id = (select player from g)), 'number remembered from the list');

set local role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-000000000ca1');
insert into consent_links (player_id) select player from g;
select pg_temp.check((select count(*) = 1 from consent_links where player_id = (select player from g)), 'coach creates and sees the link');
select pg_temp.as_user('00000000-0000-0000-0000-000000000ca2');
select pg_temp.check((select count(*) = 0 from consent_links), 'others see no links');
do $$ begin
  insert into consent_links (player_id) select player from g;
  raise exception 'FAIL: other user created a link';
exception when insufficient_privilege then null; end $$;
reset role;
select 'coach_helpers_test: ok';
rollback;
