-- Nominations are not visible to coaches; unavailability can be partial over several days. Rolled back.
begin;
update public.region_settings set nominations = true;
create or replace function pg_temp.as_user(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role','authenticated')::text, true);
$$;
create or replace function pg_temp.check(cond boolean, label text) returns void language plpgsql as $$
begin if not coalesce(cond, false) then raise exception 'FAIL: %', label; end if; end $$;

insert into auth.users (id, email, instance_id, aud, role) values
 ('00000000-0000-0000-0000-0000000007a1','coach@np.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000007a2','scorer@np.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000007a3','ref@np.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated');
update profiles set is_table_official = true, region = 'SR6' where id = '00000000-0000-0000-0000-0000000007a2';
update profiles set is_referee = true, region = 'SR6' where id = '00000000-0000-0000-0000-0000000007a3';

create temp table g as
  select gen_random_uuid() as id,
         (select id from teams where name = 'U-BT Gri' and category_id = (select id from categories where code = 'U10M')) as ubt,
         (select id from teams where name = 'BeSport Basketball' and category_id = (select id from categories where code = 'U10M')) as bes;
grant select on g to authenticated;
insert into team_coaches (team_id, user_id) select ubt, '00000000-0000-0000-0000-0000000007a1' from g;
insert into games (id, competition, category_id, region, home_team_id, away_team_id, starts_at)
  select id, 'friendly', (select id from categories where code = 'U10M'), 'SR6', ubt, bes, now() + interval '1 day' from g;
insert into game_officials (game_id, position, user_id, status)
  select id, 'scorer', '00000000-0000-0000-0000-0000000007a2', 'accepted' from g;
-- new nominations start as pending: accept it
update game_officials set status = 'accepted' where game_id = (select id from g);
select pg_temp.check((select status = 'accepted' from game_officials where game_id = (select id from g)), 'accepted');

set local role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000007a1');
select pg_temp.check((select count(*) = 0 from game_officials where game_id = (select id from g)), 'coach sees no nominations');
select pg_temp.as_user('00000000-0000-0000-0000-0000000007a3');
select pg_temp.check((select count(*) = 1 from game_officials where game_id = (select id from g)), 'referee sees the accepted nomination');
select pg_temp.as_user('00000000-0000-0000-0000-0000000007a2');
select pg_temp.check((select count(*) = 1 from game_officials where game_id = (select id from g)), 'official sees own nomination');

-- Saturday–Sunday, 10:00–15:00 each day
insert into official_unavailability (user_id, start_date, end_date, start_time, end_time)
  values ('00000000-0000-0000-0000-0000000007a2', current_date + 5, current_date + 6, '10:00', '15:00');
select pg_temp.check((select count(*) = 1 from official_unavailability where user_id = '00000000-0000-0000-0000-0000000007a2'),
                     'partial unavailability over two days');

rollback;
select 'nominations_private_test OK';
