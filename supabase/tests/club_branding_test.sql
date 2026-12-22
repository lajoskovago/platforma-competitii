-- Club page design and team logos: colours must be #rrggbb, sections only the known ones,
-- a team's own logo wins over its club's on the public views, visitors read the design,
-- nobody writes it directly. Rolled back.
begin;
create or replace function pg_temp.check(cond boolean, label text) returns void language plpgsql as $$
begin if not coalesce(cond, false) then raise exception 'FAIL: %', label; end if; end $$;

insert into clubs (id, name, city, logo_path) values ('00000000-0000-0000-0000-000000000ee1', 'Club Branding Test', 'Oradea', 'clubs/x/club.png');
-- public_teams lists teams that play somewhere: put both in an existing group of their category
create temp table g on commit drop as
  select gr.id as group_id, t.category_id from groups gr join tournaments t on t.id = gr.tournament_id limit 1;
insert into teams (id, name, club_id, category_id)
  select '00000000-0000-0000-0000-000000000ee2', 'Branding Test A', '00000000-0000-0000-0000-000000000ee1', category_id from g;
insert into teams (id, name, club_id, category_id, logo_path)
  select '00000000-0000-0000-0000-000000000ee3', 'Branding Test B', '00000000-0000-0000-0000-000000000ee1', category_id, 'teams/x/team.png' from g;
insert into group_teams (group_id, team_id) select group_id, '00000000-0000-0000-0000-000000000ee2' from g;
insert into group_teams (group_id, team_id) select group_id, '00000000-0000-0000-0000-000000000ee3' from g;

select pg_temp.check((select page_sections from clubs where id = '00000000-0000-0000-0000-000000000ee1') = array['news','games','results','gallery'], 'default sections');

do $$ begin
  update clubs set color_primary = 'red' where id = '00000000-0000-0000-0000-000000000ee1';
  raise exception 'FAIL: bad colour accepted';
exception when check_violation then null; end $$;
do $$ begin
  update clubs set page_sections = array['news','shop'] where id = '00000000-0000-0000-0000-000000000ee1';
  raise exception 'FAIL: unknown section accepted';
exception when check_violation then null; end $$;
do $$ begin
  update clubs set page_style = 'fancy' where id = '00000000-0000-0000-0000-000000000ee1';
  raise exception 'FAIL: unknown page style accepted';
exception when check_violation then null; end $$;
select pg_temp.check((select page_style from clubs where id = '00000000-0000-0000-0000-000000000ee1') = 'classic', 'default style is classic');
update clubs set page_style = 'sport', tiktok = 'tiktok.com/@test' where id = '00000000-0000-0000-0000-000000000ee1';
update clubs set color_primary = '#0B5D3B', color_accent = '#F2C14E', page_sections = array['games','news']
 where id = '00000000-0000-0000-0000-000000000ee1';

set local role anon;
select pg_temp.check((select club_logo from public_teams where team_id = '00000000-0000-0000-0000-000000000ee2') = 'clubs/x/club.png', 'team without logo shows the club logo');
select pg_temp.check((select club_logo from public_teams where team_id = '00000000-0000-0000-0000-000000000ee3') = 'teams/x/team.png', 'team logo wins');
select pg_temp.check((select color_primary || color_accent from public_clubs where id = '00000000-0000-0000-0000-000000000ee1') = '#0B5D3B#F2C14E', 'visitors read the colours');
select pg_temp.check((select page_style || tiktok from public_clubs where id = '00000000-0000-0000-0000-000000000ee1') = 'sporttiktok.com/@test', 'visitors read the style and TikTok');
select pg_temp.check((select page_sections from public_clubs where id = '00000000-0000-0000-0000-000000000ee1') = array['games','news'], 'visitors read the section order');
do $$ begin
  update clubs set color_primary = '#000000' where id = '00000000-0000-0000-0000-000000000ee1';
  if found then raise exception 'FAIL: anon changed a club colour'; end if;
exception when insufficient_privilege then null; end $$;
do $$ begin
  update teams set logo_path = 'evil' where id = '00000000-0000-0000-0000-000000000ee2';
  if found then raise exception 'FAIL: anon changed a team logo'; end if;
exception when insufficient_privilege then null; end $$;
reset role;

select 'club_branding_test: ok';
rollback;
