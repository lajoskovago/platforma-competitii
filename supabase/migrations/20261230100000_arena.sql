-- Arena: live games for the fans in the gym (step 1: quiz).
-- A club prepares quizzes; a host runs a session on the arena screen (laptop) and controls it from a phone.
-- Fans join without an account (PIN / QR + nickname). Everything the fans do goes through server code
-- with the service key: the arena tables are not readable by anon at all.

-- Club marketing people: prepare quizzes and run the arena for their club (club managers can too).
create table public.club_marketers (
  club_id uuid not null references public.clubs (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  added_by uuid references public.profiles (id) on delete set null,
  added_at timestamptz not null default now(),
  primary key (club_id, user_id)
);
create index on public.club_marketers (user_id);

/** Club managers, club marketers and admins run the club's arena. */
create or replace function public.can_run_arena(p_club_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_admin()
      or exists (select 1 from public.club_managers m where m.club_id = p_club_id and m.user_id = auth.uid())
      or exists (select 1 from public.club_marketers m where m.club_id = p_club_id and m.user_id = auth.uid());
$$;
revoke execute on function public.can_run_arena(uuid) from anon, public;
grant execute on function public.can_run_arena(uuid) to authenticated, service_role;

alter table public.club_marketers enable row level security;
create policy "read" on public.club_marketers for select to authenticated
  using (user_id = auth.uid() or public.is_admin() or public.is_club_manager(club_id));
create policy "manage_insert" on public.club_marketers for insert to authenticated
  with check (public.is_admin() or public.is_club_manager(club_id));
create policy "manage_delete" on public.club_marketers for delete to authenticated
  using (public.is_admin() or public.is_club_manager(club_id));

create table public.arena_quizzes (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs (id) on delete cascade,
  title text not null check (length(title) between 2 and 120),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.arena_quizzes (club_id);

-- kind: choice (one or more correct), truefalse, number (closest wins), order (put in the right order), poll (no right answer)
create table public.arena_questions (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.arena_quizzes (id) on delete cascade,
  position int not null default 0,
  kind text not null check (kind in ('choice', 'truefalse', 'number', 'order', 'poll')),
  prompt text not null check (length(prompt) between 2 and 300),
  image_path text,
  -- answers as shown (for 'order': in the CORRECT order; phones get them shuffled)
  options text[] not null default '{}',
  -- indexes of the correct options (choice / truefalse)
  correct int[] not null default '{}',
  number_answer numeric,
  -- 'number': answers within this distance still score (fewer points the further away)
  number_tolerance numeric,
  time_limit int not null default 20 check (time_limit between 5 and 120),
  points int not null default 1000 check (points between 0 and 5000),
  created_at timestamptz not null default now()
);
create index on public.arena_questions (quiz_id, position);

create table public.arena_sessions (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.arena_quizzes (id) on delete cascade,
  club_id uuid not null references public.clubs (id) on delete cascade,
  pin text not null,
  -- lobby -> question -> reveal -> (leaderboard) -> question ... -> ended
  status text not null default 'lobby' check (status in ('lobby', 'question', 'reveal', 'leaderboard', 'ended')),
  current_index int not null default -1,
  question_started_at timestamptz,
  -- bumped on every change: phones and the screen compare it to know something happened
  version int not null default 0,
  host_id uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  ended_at timestamptz
);
-- a PIN is unique among the sessions still running
create unique index arena_sessions_open_pin on public.arena_sessions (pin) where status <> 'ended';
create index on public.arena_sessions (club_id, created_at desc);

create table public.arena_players (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.arena_sessions (id) on delete cascade,
  nickname text not null check (length(nickname) between 2 and 20),
  -- sha256 of the secret the phone keeps; the phone proves it is this player with the secret
  token_hash text not null,
  kicked boolean not null default false,
  prize_code text,
  joined_at timestamptz not null default now()
);
create unique index arena_players_nick on public.arena_players (session_id, lower(nickname));
create index on public.arena_players (session_id);

create table public.arena_answers (
  session_id uuid not null references public.arena_sessions (id) on delete cascade,
  question_id uuid not null references public.arena_questions (id) on delete cascade,
  player_id uuid not null references public.arena_players (id) on delete cascade,
  answer jsonb not null,
  answered_at timestamptz not null default now(),
  ms int not null,
  correct boolean,
  points int not null default 0,
  primary key (player_id, question_id)
);
create index on public.arena_answers (session_id, question_id);
create index on public.arena_answers (session_id, player_id);

-- quizzes and questions: the club's people read and edit them; sessions/players/answers: read by the
-- club's people (the screen and the remote); all writes to sessions/players/answers go through the server.
alter table public.arena_quizzes enable row level security;
alter table public.arena_questions enable row level security;
alter table public.arena_sessions enable row level security;
alter table public.arena_players enable row level security;
alter table public.arena_answers enable row level security;

create policy "club" on public.arena_quizzes for all to authenticated
  using (public.can_run_arena(club_id)) with check (public.can_run_arena(club_id));
create policy "club" on public.arena_questions for all to authenticated
  using (exists (select 1 from public.arena_quizzes q where q.id = quiz_id and public.can_run_arena(q.club_id)))
  with check (exists (select 1 from public.arena_quizzes q where q.id = quiz_id and public.can_run_arena(q.club_id)));
create policy "club_read" on public.arena_sessions for select to authenticated using (public.can_run_arena(club_id));
create policy "club_read" on public.arena_players for select to authenticated
  using (exists (select 1 from public.arena_sessions s where s.id = session_id and public.can_run_arena(s.club_id)));
create policy "club_read" on public.arena_answers for select to authenticated
  using (exists (select 1 from public.arena_sessions s where s.id = session_id and public.can_run_arena(s.club_id)));

revoke all on public.arena_quizzes, public.arena_questions, public.arena_sessions, public.arena_players,
  public.arena_answers, public.club_marketers from anon;
revoke insert, update, delete on public.arena_sessions, public.arena_players, public.arena_answers from authenticated;

-- question pictures: public to read (shown on the big screen and the phones), uploaded by the server
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('arena-images', 'arena-images', true, 600000, array['image/webp', 'image/png', 'image/jpeg'])
on conflict (id) do nothing;
