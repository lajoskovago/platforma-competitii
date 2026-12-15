-- Fans follow teams on the public site and get push notifications, without an account.
-- One row per device (push subscription), with the teams it follows. Only the server
-- (service role) reads and writes these tables.

create table public.team_follows (
  endpoint     text primary key check (endpoint ~ '^https://' and length(endpoint) <= 1000),
  p256dh       text not null check (length(p256dh) <= 200),
  auth         text not null check (length(auth) <= 100),
  team_ids     uuid[] not null default '{}' check (cardinality(team_ids) <= 30),
  user_agent   text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  last_used_at timestamptz
);
create index team_follows_team_ids on public.team_follows using gin (team_ids);
alter table public.team_follows enable row level security;
revoke all on public.team_follows from anon, authenticated;
grant select, insert, update, delete on public.team_follows to service_role;

-- each kind of message is sent once per game (reminder, start, final)
create table public.fan_notices (
  game_id uuid not null references public.games (id) on delete cascade,
  kind    text not null check (kind in ('reminder', 'start', 'final')),
  sent_at timestamptz not null default now(),
  primary key (game_id, kind)
);
alter table public.fan_notices enable row level security;
revoke all on public.fan_notices from anon, authenticated;
grant select, insert, update, delete on public.fan_notices to service_role;

-- teams that can be followed: those in a regional group or in a regional / national game
create view public.public_teams as
select tm.id as team_id, tm.name as team_name, cl.id as club_id, cl.name as club_name, cl.city as club_city,
       c.code as category_code, c.name as category_name, c.scope as category_scope, c.sort_order as category_sort
  from public.teams tm
  join public.clubs cl on cl.id = tm.club_id
  join public.categories c on c.id = tm.category_id
 where exists (select 1 from public.group_teams gt where gt.team_id = tm.id)
    or exists (select 1 from public.games g
                where g.competition in ('regional', 'national') and tm.id in (g.home_team_id, g.away_team_id));
grant select on public.public_teams to anon, authenticated;
