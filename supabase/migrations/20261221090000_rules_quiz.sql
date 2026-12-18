-- Rules tests for referees and table officials: a question bank, self-tests and official exams.
--
-- The questions are official exam material: they are NOT in this repository (it is public).
-- They are loaded straight into the database by scripts/import-quiz.py.
-- Nobody reads the bank directly; everything goes through the functions below, so the
-- correct answers never reach a browser during an exam.
--
--   self-test   any referee / table official (and exam managers): random questions,
--               the answer and its explanation after each one. Closed while the user
--               has an exam in progress.
--   exam        created by the owner or by an organiser's admin / referee-nominations
--               manager for their region: number of questions, articles, time limit,
--               pass mark, open/close window, audience. Each person gets their own random
--               questions, one attempt, graded on the server. The person sees their score
--               when they finish, the correct answers once the exam closes.

create table public.quiz_questions (
  code text primary key,                       -- R0001…
  text_ro text not null,
  text_en text,
  answer boolean not null,                     -- true = DA (the statement is correct)
  explanation text,
  articles smallint[] not null default '{}',   -- rule articles cited in the explanation
  active boolean not null default true,
  updated_at timestamptz not null default now()
);
create index quiz_questions_articles on public.quiz_questions using gin (articles);
alter table public.quiz_questions enable row level security;
-- no policies: only through the functions below
revoke all on public.quiz_questions from anon, authenticated;

-- Owner, or an organiser's admin / referee-nominations manager (null: of any organiser).
create or replace function public.can_manage_quiz(p_organiser text)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_master_admin()
      or public.has_organiser_role(p_organiser,
           array['organiser_admin', 'nominations_referees']::public.organiser_role[]);
$$;

-- Referees, table officials and exam managers may practise.
create or replace function public.is_quiz_user()
returns boolean language sql stable security definer set search_path = '' as $$
  select public.can_manage_quiz(null)
      or exists (select 1 from public.profiles p
                  where p.id = auth.uid() and (p.is_referee or p.is_table_official));
$$;

create table public.quiz_exams (
  id uuid primary key default gen_random_uuid(),
  organiser text not null references public.organisers (code),
  title text not null check (length(trim(title)) between 3 and 120),
  audience text not null default 'referees' check (audience in ('referees', 'table', 'both')),
  question_count smallint not null check (question_count between 5 and 100),
  duration_minutes smallint not null check (duration_minutes between 5 and 240),
  pass_percent smallint not null check (pass_percent between 1 and 100),
  articles smallint[] not null default '{}',   -- empty: all articles
  opens_at timestamptz not null,
  closes_at timestamptz not null,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  check (closes_at > opens_at)
);
alter table public.quiz_exams enable row level security;
create policy "managers" on public.quiz_exams for all to authenticated
  using (public.can_manage_quiz(organiser))
  with check (public.can_manage_quiz(organiser));
revoke all on public.quiz_exams from anon;

create table public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.quiz_exams (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  started_at timestamptz not null default now(),
  deadline timestamptz not null,
  submitted_at timestamptz,
  unique (exam_id, user_id)
);
create table public.quiz_attempt_items (
  attempt_id uuid not null references public.quiz_attempts (id) on delete cascade,
  ord smallint not null,
  question_code text not null references public.quiz_questions (code) on update cascade,
  answer boolean,
  primary key (attempt_id, ord)
);
alter table public.quiz_attempts enable row level security;
alter table public.quiz_attempt_items enable row level security;
-- attempts (no answers in them): one's own, and the exam's managers; changed only by the functions below
revoke all on public.quiz_attempts, public.quiz_attempt_items from anon, authenticated;
grant select on public.quiz_attempts to authenticated;
create policy "read" on public.quiz_attempts for select to authenticated
  using (user_id = auth.uid()
      or exists (select 1 from public.quiz_exams e where e.id = exam_id and public.can_manage_quiz(e.organiser)));
-- items: only through the functions below (they hold the answers)

-- May the current user take this exam (their region and kind of official)?
create or replace function public.quiz_eligible(p_organiser text, p_audience text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p
     where p.id = auth.uid() and p.region::text = p_organiser
       and ((p_audience in ('referees', 'both') and p.is_referee)
         or (p_audience in ('table', 'both') and p.is_table_official)));
$$;

-- Has the current user an exam running right now? (self-test is closed meanwhile)
create or replace function public.quiz_in_exam()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.quiz_attempts a
                  where a.user_id = auth.uid() and a.submitted_at is null and a.deadline > now());
$$;

-- ---------------------------------------------------------------------------
-- Self-test

create or replace function public.quiz_practice(p_count int, p_articles smallint[] default '{}')
returns table (code text, text_ro text, text_en text, articles smallint[])
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.is_quiz_user() then raise exception 'Doar arbitrii și oficialii pot da teste.' using errcode = '42501'; end if;
  if public.quiz_in_exam() then raise exception 'Aveți un examen în desfășurare. Autoevaluarea se redeschide după ce îl terminați.'; end if;
  return query
    select q.code, q.text_ro, q.text_en, q.articles
      from public.quiz_questions q
     where q.active and (coalesce(cardinality(p_articles), 0) = 0 or q.articles && p_articles)
     order by random()
     limit least(greatest(coalesce(p_count, 10), 1), 50);
end $$;

create or replace function public.quiz_check(p_code text)
returns table (answer boolean, explanation text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_quiz_user() then raise exception 'Doar arbitrii și oficialii pot da teste.' using errcode = '42501'; end if;
  if public.quiz_in_exam() then raise exception 'Aveți un examen în desfășurare.'; end if;
  return query select q.answer, q.explanation from public.quiz_questions q where q.code = p_code;
end $$;

-- Questions per article, for the self-test picker.
create or replace function public.quiz_article_counts()
returns table (article smallint, questions int)
language sql stable security definer set search_path = '' as $$
  select a, count(*)::int from public.quiz_questions q, unnest(q.articles) a
   where q.active and public.is_quiz_user()
   group by a order by a;
$$;

-- ---------------------------------------------------------------------------
-- Exams

-- Start the exam, or come back to the attempt already started. Returns the attempt id.
create or replace function public.quiz_start(p_exam uuid)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare
  e public.quiz_exams;
  v_id uuid;
begin
  select * into e from public.quiz_exams where id = p_exam;
  if e.id is null or not public.quiz_eligible(e.organiser, e.audience) then
    raise exception 'Examenul nu există sau nu vă este adresat.' using errcode = '42501';
  end if;
  select a.id into v_id from public.quiz_attempts a where a.exam_id = e.id and a.user_id = auth.uid();
  if v_id is not null then return v_id; end if;
  if now() < e.opens_at then raise exception 'Examenul nu a început încă.'; end if;
  if now() >= e.closes_at then raise exception 'Examenul s-a închis.'; end if;

  insert into public.quiz_attempts (exam_id, user_id, deadline)
  values (e.id, auth.uid(), least(now() + make_interval(mins => e.duration_minutes), e.closes_at))
  returning id into v_id;

  insert into public.quiz_attempt_items (attempt_id, ord, question_code)
  select v_id, row_number() over (), x.code
    from (select q.code from public.quiz_questions q
           where q.active and (cardinality(e.articles) = 0 or q.articles && e.articles)
           order by random() limit e.question_count) x;
  return v_id;
end $$;

-- Save one answer (null clears it), while the attempt is running.
create or replace function public.quiz_answer(p_attempt uuid, p_ord int, p_answer boolean)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.quiz_attempts a
                  where a.id = p_attempt and a.user_id = auth.uid()
                    and a.submitted_at is null and a.deadline > now()) then
    raise exception 'Timpul s-a terminat sau examenul a fost predat.';
  end if;
  update public.quiz_attempt_items set answer = p_answer where attempt_id = p_attempt and ord = p_ord;
end $$;

create or replace function public.quiz_submit(p_attempt uuid)
returns void language sql volatile security definer set search_path = '' as $$
  update public.quiz_attempts set submitted_at = least(now(), deadline)
   where id = p_attempt and user_id = auth.uid() and submitted_at is null;
$$;

-- One attempt: the questions, the person's answers and, once finished, the score.
-- Correct answers and explanations: after the exam closes (or for exam managers).
create or replace function public.quiz_attempt(p_attempt uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  a public.quiz_attempts;
  e public.quiz_exams;
  v_manager boolean;
  v_finished boolean;
  v_reveal boolean;
  v_correct int;
  v_total int;
begin
  select * into a from public.quiz_attempts where id = p_attempt;
  if a.id is null then return null; end if;
  select * into e from public.quiz_exams where id = a.exam_id;
  v_manager := public.can_manage_quiz(e.organiser);
  if a.user_id <> auth.uid() and not v_manager then return null; end if;

  v_finished := a.submitted_at is not null or a.deadline <= now();
  v_reveal := v_finished and (now() >= e.closes_at or v_manager);
  select count(*) filter (where i.answer = q.answer), count(*)
    into v_correct, v_total
    from public.quiz_attempt_items i join public.quiz_questions q on q.code = i.question_code
   where i.attempt_id = a.id;

  return jsonb_build_object(
    'id', a.id,
    'exam', jsonb_build_object('id', e.id, 'title', e.title, 'pass_percent', e.pass_percent,
                               'closes_at', e.closes_at, 'duration_minutes', e.duration_minutes),
    'person', (select p.full_name from public.profiles p where p.id = a.user_id),
    'started_at', a.started_at,
    'deadline', a.deadline,
    'submitted_at', a.submitted_at,
    'finished', v_finished,
    'revealed', v_reveal,
    'correct', case when v_finished then v_correct end,
    'total', v_total,
    'items', (select coalesce(jsonb_agg(jsonb_build_object(
                'ord', i.ord, 'code', q.code, 'text_ro', q.text_ro, 'text_en', q.text_en,
                'articles', q.articles, 'answer', i.answer,
                'correct', case when v_reveal then q.answer end,
                'explanation', case when v_reveal then q.explanation end) order by i.ord), '[]'::jsonb)
                from public.quiz_attempt_items i join public.quiz_questions q on q.code = i.question_code
               where i.attempt_id = a.id)
  );
end $$;

-- The exams addressed to the current user, with their own attempt and score.
create or replace function public.quiz_my_exams()
returns table (id uuid, title text, organiser text, question_count smallint, duration_minutes smallint,
               pass_percent smallint, articles smallint[], opens_at timestamptz, closes_at timestamptz,
               attempt_id uuid, deadline timestamptz, finished boolean, correct int, total int)
language sql stable security definer set search_path = '' as $$
  select e.id, e.title, e.organiser, e.question_count, e.duration_minutes, e.pass_percent,
         e.articles, e.opens_at, e.closes_at, a.id, a.deadline,
         a.id is not null and (a.submitted_at is not null or a.deadline <= now()),
         case when a.submitted_at is not null or a.deadline <= now() then
           (select count(*) filter (where i.answer = q.answer)::int
              from public.quiz_attempt_items i join public.quiz_questions q on q.code = i.question_code
             where i.attempt_id = a.id) end,
         (select count(*)::int from public.quiz_attempt_items i where i.attempt_id = a.id)
    from public.quiz_exams e
    left join public.quiz_attempts a on a.exam_id = e.id and a.user_id = auth.uid()
   where public.quiz_eligible(e.organiser, e.audience)
   order by e.opens_at desc;
$$;

-- Exam managers: everyone the exam is addressed to, with their attempt and score.
create or replace function public.quiz_exam_results(p_exam uuid)
returns table (user_id uuid, full_name text, city text, attempt_id uuid, started_at timestamptz,
               finished boolean, correct int, total int)
language plpgsql stable security definer set search_path = '' as $$
declare e public.quiz_exams;
begin
  select * into e from public.quiz_exams where id = p_exam;
  if e.id is null or not public.can_manage_quiz(e.organiser) then
    raise exception 'Nu aveți drepturi pentru acest examen.' using errcode = '42501';
  end if;
  return query
    select p.id, p.full_name, p.city, a.id, a.started_at,
           a.id is not null and (a.submitted_at is not null or a.deadline <= now()),
           case when a.id is not null and (a.submitted_at is not null or a.deadline <= now()) then
             (select count(*) filter (where i.answer = q.answer)::int
                from public.quiz_attempt_items i join public.quiz_questions q on q.code = i.question_code
               where i.attempt_id = a.id) end,
           (select count(*)::int from public.quiz_attempt_items i where i.attempt_id = a.id)
      from public.profiles p
      left join public.quiz_attempts a on a.exam_id = e.id and a.user_id = p.id
     where a.id is not null
        or (p.region::text = e.organiser
            and ((e.audience in ('referees', 'both') and p.is_referee)
              or (e.audience in ('table', 'both') and p.is_table_official)))
     order by p.full_name;
end $$;

do $$
declare f text;
begin
  foreach f in array array[
    'can_manage_quiz(text)', 'is_quiz_user()', 'quiz_eligible(text, text)', 'quiz_in_exam()',
    'quiz_practice(int, smallint[])', 'quiz_check(text)', 'quiz_article_counts()',
    'quiz_start(uuid)', 'quiz_answer(uuid, int, boolean)', 'quiz_submit(uuid)',
    'quiz_attempt(uuid)', 'quiz_my_exams()', 'quiz_exam_results(uuid)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
