-- Reminders sent to referees / table officials by the hourly job, each once:
--   answer: nomination not answered 48 hours before the game
--   result: game finished (start + 4 hours) and still without a result
create table public.official_notices (
  game_id  uuid not null references public.games (id) on delete cascade,
  user_id  uuid not null references public.profiles (id) on delete cascade,
  kind     text not null check (kind in ('answer', 'result')),
  sent_at  timestamptz not null default now(),
  primary key (game_id, user_id, kind)
);
alter table public.official_notices enable row level security;
-- no policies: only the server (service role) reads and writes it

-- region whose officials work each game (same rule as game_officials_region), for many games at once
create or replace function public.games_officials_regions(p_ids uuid[])
returns table (game_id uuid, region public.region)
language sql stable security definer set search_path = '' as $$
  select g, public.game_officials_region(g) from unnest(p_ids) as g;
$$;
revoke all on function public.games_officials_regions(uuid[]) from public, anon, authenticated;
grant execute on function public.games_officials_regions(uuid[]) to service_role;
