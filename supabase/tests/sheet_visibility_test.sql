-- Scoresheet visibility: officials, the two teams' coaches / club managers, admins. Not others. Rolled back.
begin;
create or replace function pg_temp.as_user(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role','authenticated')::text, true);
$$;
create or replace function pg_temp.check(cond boolean, label text) returns void language plpgsql as $$
begin if not coalesce(cond, false) then raise exception 'FAIL: %', label; end if; end $$;

insert into auth.users (id, email, instance_id, aud, role) values
 ('00000000-0000-0000-0000-0000000009b1','coach@sv.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000009b2','other@sv.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000009b3','ref@sv.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000009b4','news@sv.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000009b5','cm@sv.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated');
update profiles set is_referee = true, region = 'SR6' where id = '00000000-0000-0000-0000-0000000009b3';
insert into organiser_roles (organiser, user_id, role) values
 ('SR5', '00000000-0000-0000-0000-0000000009b4', 'news_editor'),
 ('SR5', '00000000-0000-0000-0000-0000000009b5', 'competition_manager');

create temp table g as
  select gen_random_uuid() as id, gen_random_uuid() as sheet,
         (select id from teams where name = 'U-BT Gri' and category_id = (select id from categories where code = 'U10M')) as ubt,
         (select id from teams where name = 'BeSport Basketball' and category_id = (select id from categories where code = 'U10M')) as bes;
grant select on g to authenticated;
insert into team_coaches (team_id, user_id) select ubt, '00000000-0000-0000-0000-0000000009b1' from g;
insert into games (id, competition, category_id, region, home_team_id, away_team_id, starts_at)
  select id, 'friendly', (select id from categories where code = 'U10M'), 'SR5', ubt, bes, now() from g;
insert into scoresheets (id, game_id, home_name, away_name) select sheet, id, 'A', 'B' from g;

set local role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000009b1');
select pg_temp.check((select count(*) = 1 from scoresheets where id = (select sheet from g)), 'coach of a team sees it');
select pg_temp.as_user('00000000-0000-0000-0000-0000000009b3');
select pg_temp.check((select count(*) = 1 from scoresheets where id = (select sheet from g)), 'any referee sees it');
select pg_temp.as_user('00000000-0000-0000-0000-0000000009b5');
select pg_temp.check((select count(*) = 1 from scoresheets where id = (select sheet from g)), 'competition manager sees it');
select pg_temp.as_user('00000000-0000-0000-0000-0000000009b2');
select pg_temp.check((select count(*) = 0 from scoresheets where id = (select sheet from g)), 'plain user does not');
select pg_temp.as_user('00000000-0000-0000-0000-0000000009b4');
select pg_temp.check((select count(*) = 0 from scoresheets where id = (select sheet from g)), 'news editor does not');
reset role;
select 'sheet_visibility_test: ok';
rollback;
