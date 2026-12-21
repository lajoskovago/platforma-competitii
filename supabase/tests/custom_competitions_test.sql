-- Custom championships: an outside organiser's admin runs only its own competitions, is never an
-- admin of SR5/SR6/national, and the public sees only published competitions. Rolled back.
begin;
create or replace function pg_temp.as_user(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role','authenticated')::text, true);
$$;
create or replace function pg_temp.check(cond boolean, label text) returns void language plpgsql as $$
begin if not coalesce(cond, false) then raise exception 'FAIL: %', label; end if; end $$;

insert into auth.users (id, email, instance_id, aud, role) values
 ('00000000-0000-0000-0000-000000000cc1','owner@cc.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated'),
 ('00000000-0000-0000-0000-000000000cc2','tgm@cc.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated'),
 ('00000000-0000-0000-0000-000000000cc3','sr6@cc.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated');
update profiles set role = 'master_admin' where id = '00000000-0000-0000-0000-000000000cc1';

set local role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-000000000cc1');
insert into organisers (code, name, kind, slug, region) values ('TGMT', 'Liga Amatori Test', 'custom', 'liga-test', 'SR6');
select public.grant_organiser_role('00000000-0000-0000-0000-000000000cc2', 'TGMT', 'organiser_admin', null);
select public.grant_organiser_role('00000000-0000-0000-0000-000000000cc3', 'SR6', 'competition_manager', null);

-- the custom organiser's admin
select pg_temp.as_user('00000000-0000-0000-0000-000000000cc2');
select pg_temp.check(not public.is_admin(), 'custom admin is not a platform/regional admin');
select pg_temp.check(not public.can_admin_region('SR6'), 'custom admin does not admin SR6');
select pg_temp.check(public.can_admin_organiser('TGMT'), 'custom admin admins its organiser');
update organisers set about = 'Liga de amatori', accent = '#123456' where code = 'TGMT';
select pg_temp.check((select accent = '#123456' from organisers where code = 'TGMT'), 'custom admin edits branding');
do $$ begin
  update organisers set slug = 'alt-slug' where code = 'TGMT';
  raise exception 'FAIL: custom admin changed the slug';
exception when raise_exception then
  if sqlerrm like 'FAIL%' then raise; end if;
end $$;
-- cannot touch another organiser
update organisers set about = 'hack' where code = 'SR6';
select pg_temp.check((select about is null from organisers where code = 'SR6'), 'custom admin cannot edit SR6');

insert into categories (id, code, name, scope, organiser, sort_order) values
 ('00000000-0000-0000-0000-000000000cd1', 'TGMT-SM', 'Seniori Masculin', 'custom', 'TGMT', 1);
insert into competitions (id, organiser, category_id, name, slug) values
 ('00000000-0000-0000-0000-000000000ce1', 'TGMT', '00000000-0000-0000-0000-000000000cd1', 'Liga 2026-2027', 'liga-2026-2027');
insert into competition_stages (id, competition_id, name, kind, legs) values
 ('00000000-0000-0000-0000-000000000cf1', '00000000-0000-0000-0000-000000000ce1', 'Sezonul regulat', 'league', 2);
insert into stage_groups (id, stage_id, name) values ('00000000-0000-0000-0000-000000000ca1', '00000000-0000-0000-0000-000000000cf1', 'Clasament');
insert into clubs (id, name, city) values
 ('00000000-0000-0000-0000-000000000cb1', 'Amatori Unu', 'Târgu Mureș'),
 ('00000000-0000-0000-0000-000000000cb2', 'Amatori Doi', 'Târgu Mureș');
insert into teams (id, club_id, category_id, name) values
 ('00000000-0000-0000-0000-000000000c71', '00000000-0000-0000-0000-000000000cb1', '00000000-0000-0000-0000-000000000cd1', 'Amatori Unu'),
 ('00000000-0000-0000-0000-000000000c72', '00000000-0000-0000-0000-000000000cb2', '00000000-0000-0000-0000-000000000cd1', 'Amatori Doi');
insert into stage_group_teams (group_id, team_id) values
 ('00000000-0000-0000-0000-000000000ca1', '00000000-0000-0000-0000-000000000c71'),
 ('00000000-0000-0000-0000-000000000ca1', '00000000-0000-0000-0000-000000000c72');
insert into games (id, competition, stage_group_id, home_team_id, away_team_id, starts_at) values
 ('00000000-0000-0000-0000-000000000c91', 'custom', '00000000-0000-0000-0000-000000000ca1',
  '00000000-0000-0000-0000-000000000c71', '00000000-0000-0000-0000-000000000c72', now() + interval '3 days');
select pg_temp.check((select category_id = '00000000-0000-0000-0000-000000000cd1' and region = 'SR6' from games where id = '00000000-0000-0000-0000-000000000c91'),
  'custom game gets the competition category and the organiser region');
-- a team in a regional category cannot be created by the custom admin
do $$ begin
  insert into teams (club_id, category_id, name) select '00000000-0000-0000-0000-000000000cb1', id, 'Intrus' from categories where scope = 'regional' limit 1;
  raise exception 'FAIL: custom admin created a regional team';
exception when insufficient_privilege then null; end $$;
-- a team outside the stage cannot play a game of the stage
do $$ begin
  insert into games (competition, stage_group_id, home_team_id, away_team_id, starts_at)
  select 'custom', '00000000-0000-0000-0000-000000000ca1', '00000000-0000-0000-0000-000000000c71', t.id, now()
    from teams t where t.category_id <> '00000000-0000-0000-0000-000000000cd1' limit 1;
  raise exception 'FAIL: game with a team outside the stage';
exception when raise_exception then
  if sqlerrm like 'FAIL%' then raise; end if;
end $$;

-- an SR6 competition manager cannot manage the custom championship
select pg_temp.as_user('00000000-0000-0000-0000-000000000cc3');
select pg_temp.check(not public.can_admin_organiser('TGMT'), 'SR6 manager does not admin TGMT');
update games set home_score = 99 where id = '00000000-0000-0000-0000-000000000c91';
select pg_temp.check((select home_score is null from games where id = '00000000-0000-0000-0000-000000000c91'), 'SR6 manager cannot change the custom game');
do $$ begin
  insert into competitions (organiser, category_id, name, slug) values ('TGMT', '00000000-0000-0000-0000-000000000cd1', 'Intrus', 'intrus');
  raise exception 'FAIL: SR6 manager created a TGMT competition';
exception when insufficient_privilege then null; end $$;

-- the public sees the competition only once the organiser and the competition are published
reset role;
set local role anon;
select pg_temp.check((select count(*) = 0 from public_competitions where organiser = 'TGMT'), 'draft is hidden');
select pg_temp.check((select count(*) = 0 from public_games where id = '00000000-0000-0000-0000-000000000c91'), 'draft game is hidden');
select pg_temp.check((select count(*) = 0 from organisers where code = 'TGMT'), 'unpublished organiser is hidden from visitors');
reset role;
update organisers set published = true where code = 'TGMT';
update competitions set status = 'published' where id = '00000000-0000-0000-0000-000000000ce1';
set local role anon;
select pg_temp.check((select count(*) = 1 from public_competitions where organiser = 'TGMT'), 'published competition is public');
select pg_temp.check((select count(*) = 1 from organisers where code = 'TGMT'), 'published organiser is visible');
select pg_temp.check((select competition_slug = 'liga-2026-2027' from public_games where id = '00000000-0000-0000-0000-000000000c91'), 'published game is public');
select pg_temp.check((select count(*) = 2 from public_stage_group_teams where group_id = '00000000-0000-0000-0000-000000000ca1'), 'teams are public');
reset role;
select 'custom_competitions_test: ok';
rollback;
