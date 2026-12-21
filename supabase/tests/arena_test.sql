-- Arena: a club's quizzes are seen and edited only by its managers, marketers and admins;
-- sessions, players and answers are written only by the server; anon reads nothing. Rolled back.
begin;
create or replace function pg_temp.as_user(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role','authenticated')::text, true);
$$;
create or replace function pg_temp.check(cond boolean, label text) returns void language plpgsql as $$
begin if not coalesce(cond, false) then raise exception 'FAIL: %', label; end if; end $$;

insert into auth.users (id, email, instance_id, aud, role) values
 ('00000000-0000-0000-0000-0000000009a1','mgr@ar.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000009a2','mkt@ar.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000009a3','other@ar.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated');
insert into clubs (id, name, city) values
 ('00000000-0000-0000-0000-0000000009c1', 'Club Arena A', 'Oradea'),
 ('00000000-0000-0000-0000-0000000009c2', 'Club Arena B', 'Arad');
insert into club_managers (club_id, user_id) values
 ('00000000-0000-0000-0000-0000000009c1', '00000000-0000-0000-0000-0000000009a1'),
 ('00000000-0000-0000-0000-0000000009c2', '00000000-0000-0000-0000-0000000009a3');

set local role authenticated;
-- the club manager adds a marketer and a quiz
select pg_temp.as_user('00000000-0000-0000-0000-0000000009a1');
insert into club_marketers (club_id, user_id) values ('00000000-0000-0000-0000-0000000009c1', '00000000-0000-0000-0000-0000000009a2');
insert into arena_quizzes (id, club_id, title) values ('00000000-0000-0000-0000-0000000009d1', '00000000-0000-0000-0000-0000000009c1', 'Quiz A');
-- another club's manager cannot add marketers to club A
select pg_temp.as_user('00000000-0000-0000-0000-0000000009a3');
do $$ begin
  insert into club_marketers (club_id, user_id) values ('00000000-0000-0000-0000-0000000009c1', '00000000-0000-0000-0000-0000000009a3');
  raise exception 'FAIL: other club manager added a marketer';
exception when insufficient_privilege then null; end $$;
select pg_temp.check((select count(*) = 0 from arena_quizzes), 'other club sees no quiz of club A');
do $$ begin
  insert into arena_quizzes (club_id, title) values ('00000000-0000-0000-0000-0000000009c1', 'Intrus');
  raise exception 'FAIL: other club created a quiz for club A';
exception when insufficient_privilege then null; end $$;

-- the marketer edits the quiz
select pg_temp.as_user('00000000-0000-0000-0000-0000000009a2');
select pg_temp.check((select count(*) = 1 from arena_quizzes), 'marketer sees the club quiz');
insert into arena_questions (quiz_id, kind, prompt, options, correct) values
 ('00000000-0000-0000-0000-0000000009d1', 'choice', 'Cine a câștigat?', array['A', 'B'], array[0]);
select pg_temp.check((select count(*) = 1 from arena_questions), 'marketer adds a question');
-- sessions are opened by the server only
do $$ begin
  insert into arena_sessions (quiz_id, club_id, pin) values ('00000000-0000-0000-0000-0000000009d1', '00000000-0000-0000-0000-0000000009c1', '123456');
  raise exception 'FAIL: user opened a session directly';
exception when insufficient_privilege then null; end $$;

reset role;
insert into arena_sessions (id, quiz_id, club_id, pin) values ('00000000-0000-0000-0000-0000000009e1', '00000000-0000-0000-0000-0000000009d1', '00000000-0000-0000-0000-0000000009c1', '123456');
insert into arena_players (session_id, nickname, token_hash) values ('00000000-0000-0000-0000-0000000009e1', 'Fan1', 'x');
set local role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000009a2');
select pg_temp.check((select count(*) = 1 from arena_players), 'marketer sees the players');
do $$ begin
  update arena_players set kicked = true;
  raise exception 'FAIL: user changed players directly';
exception when insufficient_privilege then null; end $$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000009a3');
select pg_temp.check((select count(*) = 0 from arena_sessions), 'other club sees no session');

reset role;
set local role anon;
do $$ begin
  perform count(*) from arena_players;
  raise exception 'FAIL: anon read players';
exception when insufficient_privilege then null; end $$;
do $$ begin
  perform count(*) from arena_quizzes;
  raise exception 'FAIL: anon read quizzes';
exception when insufficient_privilege then null; end $$;
reset role;
-- an open PIN is unique
do $$ begin
  insert into arena_sessions (quiz_id, club_id, pin) values ('00000000-0000-0000-0000-0000000009d1', '00000000-0000-0000-0000-0000000009c1', '123456');
  raise exception 'FAIL: duplicate open PIN';
exception when unique_violation then null; end $$;
select 'arena_test: ok';
rollback;
