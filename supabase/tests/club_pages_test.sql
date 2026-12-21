-- Club pages: everyone reads visible posts, albums and sponsors; nobody writes them directly
-- (only the server, after permission checks); reports stay private; clubs get unique slugs. Rolled back.
begin;
create or replace function pg_temp.as_user(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role','authenticated')::text, true);
$$;
create or replace function pg_temp.check(cond boolean, label text) returns void language plpgsql as $$
begin if not coalesce(cond, false) then raise exception 'FAIL: %', label; end if; end $$;

insert into auth.users (id, email, instance_id, aud, role) values
 ('00000000-0000-0000-0000-000000000dd1','mgr@cp.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated');

-- slugs: made from the name, unique, diacritics removed
insert into clubs (id, name, city) values
 ('00000000-0000-0000-0000-000000000de1', 'CS Știința Târgu Mureș Test', 'Târgu Mureș'),
 ('00000000-0000-0000-0000-000000000de2', 'CS Stiinta Targu-Mures Test', 'Târgu Mureș');
select pg_temp.check((select slug from clubs where id = '00000000-0000-0000-0000-000000000de1') = 'cs-stiinta-targu-mures-test', 'slug from name');
select pg_temp.check((select slug from clubs where id = '00000000-0000-0000-0000-000000000de2') = 'cs-stiinta-targu-mures-test-2', 'second club gets -2');
select pg_temp.check((select count(*) = count(distinct slug) from clubs), 'all slugs unique');
insert into club_managers (club_id, user_id) values ('00000000-0000-0000-0000-000000000de1', '00000000-0000-0000-0000-000000000dd1');

-- server writes (service role / owner)
insert into club_posts (id, club_id, title, body) values
 ('00000000-0000-0000-0000-000000000df1', '00000000-0000-0000-0000-000000000de1', 'Vizibilă', 'text'),
 ('00000000-0000-0000-0000-000000000df2', '00000000-0000-0000-0000-000000000de1', 'Ascunsă', 'text');
update club_posts set hidden_at = now() where id = '00000000-0000-0000-0000-000000000df2';
insert into club_post_reports (post_id, reason) values ('00000000-0000-0000-0000-000000000df1', 'test semnalare');
insert into club_albums (id, club_id, title) values ('00000000-0000-0000-0000-000000000da1', '00000000-0000-0000-0000-000000000de1', 'Album');
insert into club_photos (album_id, club_id, path) values ('00000000-0000-0000-0000-000000000da1', '00000000-0000-0000-0000-000000000de1', 'x/y.webp');
insert into club_sponsors (club_id, name) values ('00000000-0000-0000-0000-000000000de1', 'Sponsor');
update clubs set about = 'Despre', recruit_on = true, recruit_text = 'Vino la noi la antrenament' where id = '00000000-0000-0000-0000-000000000de1';

-- visitors (no account)
set local role anon;
select pg_temp.check((select count(*) from club_posts where club_id = '00000000-0000-0000-0000-000000000de1') = 1, 'anon sees only visible posts');
select pg_temp.check((select count(*) from club_albums where club_id = '00000000-0000-0000-0000-000000000de1') = 1, 'anon sees albums');
select pg_temp.check((select count(*) from club_photos where club_id = '00000000-0000-0000-0000-000000000de1') = 1, 'anon sees photos');
select pg_temp.check((select count(*) from club_sponsors where club_id = '00000000-0000-0000-0000-000000000de1') = 1, 'anon sees sponsors');
select pg_temp.check((select about from public_clubs where id = '00000000-0000-0000-0000-000000000de1') = 'Despre', 'anon reads the public club page');
do $$ begin
  perform 1 from club_post_reports;
  raise exception 'FAIL: anon read reports';
exception when insufficient_privilege then null; end $$;
do $$ begin
  insert into club_posts (club_id, title) values ('00000000-0000-0000-0000-000000000de1', 'Hack');
  raise exception 'FAIL: anon wrote a post';
exception when insufficient_privilege then null; end $$;
reset role;

-- even the club's manager writes only through the server
set local role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-000000000dd1');
do $$ begin
  insert into club_posts (club_id, title) values ('00000000-0000-0000-0000-000000000de1', 'Direct');
  raise exception 'FAIL: manager wrote a post directly';
exception when insufficient_privilege then null; end $$;
do $$ begin
  update club_posts set hidden_at = null where id = '00000000-0000-0000-0000-000000000df2';
  raise exception 'FAIL: manager un-hid a post directly';
exception when insufficient_privilege then null; end $$;
do $$ begin
  perform 1 from club_post_reports;
  raise exception 'FAIL: manager read reports';
exception when insufficient_privilege then null; end $$;
do $$ begin
  insert into club_photos (album_id, club_id, path) values ('00000000-0000-0000-0000-000000000da1', '00000000-0000-0000-0000-000000000de1', 'a.webp');
  raise exception 'FAIL: manager added a photo directly';
exception when insufficient_privilege then null; end $$;
select pg_temp.check((select count(*) from club_posts where club_id = '00000000-0000-0000-0000-000000000de1') = 1, 'manager sees only visible posts through the API');
reset role;

-- following a club
insert into team_follows (endpoint, p256dh, auth, team_ids, club_ids)
values ('https://push.example/test-cp', 'k', 'a', '{}', array['00000000-0000-0000-0000-000000000de1']::uuid[]);
select pg_temp.check((select count(*) from team_follows where club_ids && array['00000000-0000-0000-0000-000000000de1']::uuid[]) = 1, 'club follow stored');

select 'club_pages_test OK';
rollback;
