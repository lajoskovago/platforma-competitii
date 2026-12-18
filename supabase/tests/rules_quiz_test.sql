-- Rules tests: who may practise, the exam flow, what is revealed when. Rolled back.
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
 ('00000000-0000-0000-0000-0000000000d1','ref5.quiz@t.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000000d2','table5.quiz@t.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000000d3','ref6.quiz@t.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000000d4','coach.quiz@t.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000000d5','mgr5.quiz@t.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000000d6','mgr6.quiz@t.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated');
update profiles set region = 'SR5', is_referee = true where id = '00000000-0000-0000-0000-0000000000d1';
update profiles set region = 'SR5', is_table_official = true where id = '00000000-0000-0000-0000-0000000000d2';
update profiles set region = 'SR6', is_referee = true where id = '00000000-0000-0000-0000-0000000000d3';
update profiles set region = 'SR5' where id in ('00000000-0000-0000-0000-0000000000d4', '00000000-0000-0000-0000-0000000000d5');
insert into organiser_roles (organiser, user_id, role) values
 ('SR5', '00000000-0000-0000-0000-0000000000d5', 'nominations_referees'),
 ('SR6', '00000000-0000-0000-0000-0000000000d6', 'nominations_referees');

-- a small known bank: 6 questions, 3 true
update quiz_questions set active = false;
insert into quiz_questions (code, text_ro, answer, explanation, articles) values
 ('TQ1', 'q1', true,  'e1', '{24}'), ('TQ2', 'q2', false, 'e2', '{24}'), ('TQ3', 'q3', true,  'e3', '{25}'),
 ('TQ4', 'q4', false, 'e4', '{25}'), ('TQ5', 'q5', true,  'e5', '{29}'), ('TQ6', 'q6', false, 'e6', '{29}');

set local role authenticated;

-- the bank itself is never readable
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d1');
select pg_temp.expect_fail($q$select count(*) from quiz_questions$q$, 'direct read of the bank');
select pg_temp.expect_fail($q$select count(*) from quiz_attempt_items$q$, 'direct read of attempt items');

-- self-test: officials and managers yes, coaches no
select pg_temp.check((select count(*) from quiz_practice(10)) = 6, 'referee practises');
select pg_temp.check((select count(*) from quiz_practice(10, '{24}')) = 2, 'filter by article');
select pg_temp.check((select answer from quiz_check('TQ2')) = false, 'check returns the answer');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d2');
select pg_temp.check((select count(*) from quiz_practice(3)) = 3, 'table official practises');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d5');
select pg_temp.check((select count(*) from quiz_practice(3)) = 3, 'manager practises');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d4');
select pg_temp.expect_fail($q$select * from quiz_practice(3)$q$, 'coach cannot practise');
select pg_temp.expect_fail($q$select * from quiz_check('TQ1')$q$, 'coach cannot read answers');

-- exams: only managers of that organiser create them
select pg_temp.expect_fail($q$insert into quiz_exams (organiser, title, question_count, duration_minutes, pass_percent, opens_at, closes_at)
  values ('SR5', 'Coach exam', 5, 30, 70, now(), now() + interval '1 day')$q$, 'coach creates exam');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d6');
select pg_temp.expect_fail($q$insert into quiz_exams (organiser, title, question_count, duration_minutes, pass_percent, opens_at, closes_at)
  values ('SR5', 'Wrong region', 5, 30, 70, now(), now() + interval '1 day')$q$, 'SR6 manager creates SR5 exam');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d5');
create temp table ex as select gen_random_uuid() as id, gen_random_uuid() as future;
grant select on ex to authenticated;
insert into quiz_exams (id, organiser, title, audience, question_count, duration_minutes, pass_percent, opens_at, closes_at)
  select id, 'SR5', 'Examen decembrie', 'referees', 5, 30, 60, now() - interval '1 hour', now() + interval '1 day' from ex;
insert into quiz_exams (id, organiser, title, audience, question_count, duration_minutes, pass_percent, opens_at, closes_at)
  select future, 'SR5', 'Examen viitor', 'both', 5, 30, 60, now() + interval '1 day', now() + interval '2 days' from ex;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d6');
select pg_temp.check((select count(*) from quiz_exams) = 0, 'SR6 manager does not see SR5 exams');

-- who sees the exam
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d3');
select pg_temp.check((select count(*) from quiz_my_exams()) = 0, 'SR6 referee: no SR5 exams');
select pg_temp.expect_fail($q$select quiz_start((select id from ex))$q$, 'SR6 referee starts SR5 exam');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d2');
select pg_temp.check((select count(*) from quiz_my_exams()) = 1, 'table official sees only the "both" exam');
select pg_temp.expect_fail($q$select quiz_start((select id from ex))$q$, 'table official starts referees exam');
select pg_temp.expect_fail($q$select quiz_start((select future from ex))$q$, 'exam not open yet');

-- the referee takes it
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d1');
select pg_temp.check((select count(*) from quiz_my_exams()) = 2, 'referee sees both exams');
create temp table att as select quiz_start((select id from ex)) as id;
select pg_temp.check((select quiz_start((select id from ex))) = (select id from att), 'second start resumes the attempt');
select pg_temp.check(jsonb_array_length(quiz_attempt((select id from att))->'items') = 5, '5 questions drawn');
select pg_temp.check(not (quiz_attempt((select id from att))->'items'->0 ? 'correct')
                     or quiz_attempt((select id from att))->'items'->0->'correct' = 'null', 'no answers while running');
select pg_temp.check(quiz_attempt((select id from att))->'correct' = 'null', 'no score while running');
select pg_temp.expect_fail($q$select * from quiz_practice(3)$q$, 'self-test closed during an exam');
select pg_temp.expect_fail($q$select * from quiz_check('TQ1')$q$, 'answers closed during an exam');
-- answer everything with the correct answer except the first one
reset role;
create temp table key as
  select i.ord, q.answer from quiz_attempt_items i join quiz_questions q on q.code = i.question_code
   where i.attempt_id = (select id from att);
grant select on key to authenticated;
set local role authenticated;
select quiz_answer((select id from att), ord, case when ord = 1 then not answer else answer end) from key;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d2');
select pg_temp.expect_fail($q$select quiz_answer((select id from att), 2, true)$q$, 'someone else answers');
select pg_temp.check(quiz_attempt((select id from att)) is null, 'someone else reads the attempt');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d1');
select quiz_submit((select id from att));
select pg_temp.expect_fail($q$select quiz_answer((select id from att), 1, true)$q$, 'answer after submitting');
select pg_temp.check((quiz_attempt((select id from att))->>'correct')::int = 4, 'score 4 of 5');
select pg_temp.check(not (quiz_attempt((select id from att))->>'revealed')::boolean, 'answers hidden until the exam closes');
select pg_temp.check((select correct from quiz_my_exams() where id = (select id from ex)) = 4, 'score in my exams');
select pg_temp.check((select count(*) from quiz_practice(3)) = 3, 'self-test open again');

-- the manager sees results and answers
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d5');
select pg_temp.check((select correct from quiz_exam_results((select id from ex))
                       where user_id = '00000000-0000-0000-0000-0000000000d1') = 4, 'manager sees the score');
select pg_temp.check((select count(*) from quiz_exam_results((select id from ex))) = 1, 'only SR5 referees listed');
select pg_temp.check((quiz_attempt((select id from att))->>'revealed')::boolean, 'manager sees the answers');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d6');
select pg_temp.expect_fail($q$select * from quiz_exam_results((select id from ex))$q$, 'SR6 manager reads SR5 results');
select pg_temp.check((select count(*) from quiz_attempts) = 0, 'SR6 manager does not see SR5 attempts');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d5');
select pg_temp.check((select count(*) from quiz_attempts) = 1, 'SR5 manager sees the attempt');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d2');
select pg_temp.check((select count(*) from quiz_attempts) = 0, 'others do not see the attempt');

-- after the exam closes the referee sees the correct answers
reset role;
update quiz_exams set opens_at = now() - interval '2 days', closes_at = now() - interval '1 minute' where id = (select id from ex);
set local role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d1');
select pg_temp.check((quiz_attempt((select id from att))->>'revealed')::boolean, 'answers shown after closing');
select pg_temp.check(quiz_attempt((select id from att))->'items'->0->>'explanation' is not null, 'explanations shown after closing');

rollback;
