-- "Transmisiuni video" role: sets stream links only in its organiser (and city, when set). Rolled back.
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
 ('00000000-0000-0000-0000-0000000000b1','stream.sighet@t.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000000b2','stream.sr5@t.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000000b3','nobody.st@t.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated');
insert into organiser_roles (organiser, user_id, role, city) values
 ('SR5', '00000000-0000-0000-0000-0000000000b1', 'stream_editor', 'Sighetu Marmației'),
 ('SR5', '00000000-0000-0000-0000-0000000000b2', 'stream_editor', null);
insert into organiser_roles (organiser, user_id, role, city) values
 ('SR5', '00000000-0000-0000-0000-0000000000b1', 'nominations_table', 'Sighetu Marmației');
-- the city is kept only for roles that use it
select pg_temp.expect_fail($$insert into organiser_roles (organiser, user_id, role, city) values ('SR5', '00000000-0000-0000-0000-0000000000b3', 'news_editor', 'Oradea')$$, 'city on a news editor');

insert into gyms (id, name, city) values
 ('00000000-0000-0000-0000-0000000000c1', 'Sala Sighet', 'Sighetu Marmatiei'),
 ('00000000-0000-0000-0000-0000000000c2', 'Sala Oradea', 'Oradea');
insert into games (id, starts_at, competition, region, category_id, gym_id, home_external, away_external) values
 ('00000000-0000-0000-0000-0000000000d1', now() + interval '2 days', 'friendly', 'SR5', (select id from categories limit 1), '00000000-0000-0000-0000-0000000000c1', 'A', 'B'),
 ('00000000-0000-0000-0000-0000000000d2', now() + interval '2 days', 'friendly', 'SR5', (select id from categories limit 1), '00000000-0000-0000-0000-0000000000c2', 'A', 'B'),
 ('00000000-0000-0000-0000-0000000000d3', now() + interval '2 days', 'friendly', 'SR6', (select id from categories limit 1), '00000000-0000-0000-0000-0000000000c1', 'A', 'B');

set local role authenticated;

-- city-limited editor: Sighet game yes (diacritics ignored), Oradea and SR6 no
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b1');
select public.set_game_stream('00000000-0000-0000-0000-0000000000d1', 'https://youtube.com/live/sighet');
select pg_temp.expect_fail($$select public.set_game_stream('00000000-0000-0000-0000-0000000000d2', 'https://youtube.com/live/x')$$, 'city editor on an Oradea game');
select pg_temp.expect_fail($$select public.set_game_stream('00000000-0000-0000-0000-0000000000d3', 'https://youtube.com/live/x')$$, 'SR5 editor on an SR6 game');
-- city with diacritics matches the gym's city written without them (city_key fix)
select pg_temp.check(public.can_nominate_position('00000000-0000-0000-0000-0000000000d1', 'scorer'), 'Sighet table nominations match Marmatiei');
select pg_temp.check(not public.can_nominate_position('00000000-0000-0000-0000-0000000000d2', 'scorer'), 'no table nominations in Oradea');

-- sees the organiser's friendly games in the app, not another organiser's
select pg_temp.check(public.can_view_game('00000000-0000-0000-0000-0000000000d2'), 'stream editor sees SR5 friendly');
select pg_temp.check(not public.can_view_game('00000000-0000-0000-0000-0000000000d3'), 'stream editor does not see SR6 friendly');

-- whole-organiser editor: any SR5 game, not SR6
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b2');
select public.set_game_stream('00000000-0000-0000-0000-0000000000d2', 'https://youtube.com/live/oradea');
select pg_temp.expect_fail($$select public.set_game_stream('00000000-0000-0000-0000-0000000000d3', 'https://youtube.com/live/x')$$, 'SR5 editor on an SR6 game (no city)');

-- no role: refused
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b3');
select pg_temp.expect_fail($$select public.set_game_stream('00000000-0000-0000-0000-0000000000d1', 'https://youtube.com/live/x')$$, 'user without the role');

reset role;
select pg_temp.check((select stream_url from games where id = '00000000-0000-0000-0000-0000000000d1') = 'https://youtube.com/live/sighet', 'Sighet link saved');
select pg_temp.check((select stream_url from games where id = '00000000-0000-0000-0000-0000000000d2') = 'https://youtube.com/live/oradea', 'Oradea link saved');
rollback;
