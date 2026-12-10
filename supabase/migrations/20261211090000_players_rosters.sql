-- =============================================================================
-- Players and game rosters (step 1 of the digital scoresheet).
--   * players belong to a club and are assigned to one or more of its teams
--   * the licence is generated once ("2014-00042": birth year + a counter across all
--     players) and never changes, through new seasons and transfers. Players added
--     in a hurry by the officials at the table have no birth date yet: their licence
--     is generated when the club fills it in
--   * only admins move a player to another club (a transfer, kept in player_transfers)
--   * medical clearance: a "valid until" date (expired = warning only)
--   * game_rosters: the players a team uses in a game (max 12), picked by the coach;
--     locked when the scorer starts the game (games.scoresheet_started_at), after
--     which only the game's referees / table officials (and admins) change it
-- =============================================================================

create sequence public.player_licence_seq;

create table public.players (
  id                  uuid primary key default gen_random_uuid(),
  licence             text unique,
  first_name          text not null check (length(trim(first_name)) > 0),
  last_name           text not null check (length(trim(last_name)) > 0),
  birth_date          date check (birth_date > '1950-01-01'),
  gender              text check (gender in ('M', 'F')),
  club_id             uuid not null references public.clubs (id) on delete restrict,
  jersey_number       text check (jersey_number ~ '^(00|[0-9]|[1-9][0-9])$'),
  medical_valid_until date,
  notes               text,
  created_by          uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create index on public.players (club_id);
create index on public.players (last_name, first_name);

create table public.player_teams (
  player_id uuid not null references public.players (id) on delete cascade,
  team_id   uuid not null references public.teams (id) on delete cascade,
  primary key (player_id, team_id)
);
create index on public.player_teams (team_id);

create table public.player_transfers (
  id           uuid primary key default gen_random_uuid(),
  player_id    uuid not null references public.players (id) on delete cascade,
  from_club_id uuid references public.clubs (id) on delete set null,
  to_club_id   uuid references public.clubs (id) on delete set null,
  moved_by     uuid references public.profiles (id) on delete set null default auth.uid(),
  moved_at     timestamptz not null default now()
);
create index on public.player_transfers (player_id);

-- the scorer presses "start game": rosters are locked from then on
alter table public.games add column if not exists scoresheet_started_at timestamptz;

create table public.game_rosters (
  game_id       uuid not null references public.games (id) on delete cascade,
  team_id       uuid not null references public.teams (id) on delete cascade,
  player_id     uuid not null references public.players (id) on delete restrict,
  jersey_number text not null check (jersey_number ~ '^(00|[0-9]|[1-9][0-9])$'),
  is_captain    boolean not null default false,
  added_by      uuid references public.profiles (id) on delete set null default auth.uid(),
  added_at      timestamptz not null default now(),
  primary key (game_id, team_id, player_id)
);
create unique index game_rosters_jersey on public.game_rosters (game_id, team_id, jersey_number);
create unique index game_rosters_one_captain on public.game_rosters (game_id, team_id) where is_captain;

-- coaching staff written on the scoresheet for one team in one game
create table public.game_team_staff (
  game_id         uuid not null references public.games (id) on delete cascade,
  team_id         uuid not null references public.teams (id) on delete cascade,
  head_coach      text,
  assistant_coach text,
  updated_by      uuid references public.profiles (id) on delete set null default auth.uid(),
  updated_at      timestamptz not null default now(),
  primary key (game_id, team_id)
);

-- -----------------------------------------------------------------------------
-- Helpers
-- -----------------------------------------------------------------------------

-- Clubs the current user works for: as club manager, or as coach of one of its teams.
create function public.my_club_ids()
returns setof uuid language sql stable security definer set search_path = '' as $$
  select club_id from public.club_managers where user_id = auth.uid()
  union
  select t.club_id from public.teams t
    join public.team_coaches tc on tc.team_id = t.id
   where tc.user_id = auth.uid();
$$;

create function public.can_manage_club_players(p_club_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_admin() or p_club_id in (select public.my_club_ids());
$$;

-- A referee or table official nominated to the game (any position, not rejected).
create function public.is_game_official(p_game_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.game_officials
                  where game_id = p_game_id and user_id = auth.uid() and status <> 'rejected');
$$;

-- Who may change a team's roster for a game: before the start its coaches / club,
-- the game's officials and admins; after the start only the officials and admins.
create function public.can_edit_roster(p_game_id uuid, p_team_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_admin()
      or public.is_game_official(p_game_id)
      or (p_team_id in (select public.my_team_ids())
          and (select scoresheet_started_at is null from public.games where id = p_game_id));
$$;

revoke execute on function public.my_club_ids() from anon;
revoke execute on function public.can_manage_club_players(uuid) from anon;
revoke execute on function public.is_game_official(uuid) from anon;
revoke execute on function public.can_edit_roster(uuid, uuid) from anon;

-- -----------------------------------------------------------------------------
-- Triggers
-- -----------------------------------------------------------------------------

create function public.player_before_write()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.first_name := trim(new.first_name);
  new.last_name := trim(new.last_name);
  if tg_op = 'INSERT' or old.licence is null then
    new.licence := case when new.birth_date is not null then
      to_char(new.birth_date, 'YYYY') || '-' || lpad(nextval('public.player_licence_seq')::text, 5, '0') end;
  elsif new.licence is distinct from old.licence then
    raise exception 'Licența nu se poate modifica';
  end if;
  if tg_op = 'UPDATE' then
    if new.club_id is distinct from old.club_id then
      if not public.is_admin() then
        raise exception 'Doar administratorii pot transfera un jucător la alt club';
      end if;
      insert into public.player_transfers (player_id, from_club_id, to_club_id)
      values (old.id, old.club_id, new.club_id);
      -- the old club's teams no longer apply
      delete from public.player_teams pt
       using public.teams t
       where pt.player_id = old.id and t.id = pt.team_id and t.club_id <> new.club_id;
    end if;
    new.updated_at := now();
  end if;
  return new;
end $$;

create trigger player_before_write before insert or update on public.players
  for each row execute function public.player_before_write();

create function public.check_player_team()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select club_id from public.players where id = new.player_id)
     is distinct from (select club_id from public.teams where id = new.team_id) then
    raise exception 'Jucătorul poate fi repartizat doar la echipele clubului său';
  end if;
  return new;
end $$;

create trigger check_player_team before insert or update on public.player_teams
  for each row execute function public.check_player_team();

create function public.check_roster_row()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_game public.games;
begin
  select * into v_game from public.games where id = new.game_id;
  if new.team_id is distinct from v_game.home_team_id and new.team_id is distinct from v_game.away_team_id then
    raise exception 'Echipa nu joacă în acest meci';
  end if;
  if (select club_id from public.players where id = new.player_id)
     is distinct from (select club_id from public.teams where id = new.team_id) then
    raise exception 'Jucătorul nu este al clubului acestei echipe';
  end if;
  if tg_op = 'INSERT' and (select count(*) from public.game_rosters
                            where game_id = new.game_id and team_id = new.team_id) >= 12 then
    raise exception 'O echipă poate avea cel mult 12 jucători pe foaia de joc';
  end if;
  return new;
end $$;

create trigger check_roster_row before insert or update on public.game_rosters
  for each row execute function public.check_roster_row();

create function public.check_staff_row()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.games where id = new.game_id
                    and new.team_id in (home_team_id, away_team_id)) then
    raise exception 'Echipa nu joacă în acest meci';
  end if;
  new.updated_at := now();
  return new;
end $$;

create trigger check_staff_row before insert or update on public.game_team_staff
  for each row execute function public.check_staff_row();

-- -----------------------------------------------------------------------------
-- Row Level Security
-- -----------------------------------------------------------------------------
alter table public.players enable row level security;
alter table public.player_teams enable row level security;
alter table public.player_transfers enable row level security;
alter table public.game_rosters enable row level security;
alter table public.game_team_staff enable row level security;

-- players: the club's people, admins and referees / table officials (they keep the scoresheet)
create policy "read" on public.players for select to authenticated
  using (public.can_manage_club_players(club_id) or public.is_official());
create policy "club_insert" on public.players for insert to authenticated
  with check (public.can_manage_club_players(club_id));
create policy "club_update" on public.players for update to authenticated
  using (public.can_manage_club_players(club_id))
  with check (public.can_manage_club_players(club_id) or public.is_admin());
create policy "club_delete" on public.players for delete to authenticated
  using (public.can_manage_club_players(club_id));

create policy "read" on public.player_teams for select to authenticated
  using (exists (select 1 from public.players p where p.id = player_id
                  and (public.can_manage_club_players(p.club_id) or public.is_official())));
-- coaches assign players to their own teams; club managers / admins to any team of the club
create policy "manage_insert" on public.player_teams for insert to authenticated
  with check (public.is_admin() or team_id in (select public.my_team_ids()));
create policy "manage_delete" on public.player_teams for delete to authenticated
  using (public.is_admin() or team_id in (select public.my_team_ids()));

create policy "read" on public.player_transfers for select to authenticated
  using (public.is_admin() or exists (select 1 from public.players p where p.id = player_id
                                       and public.can_manage_club_players(p.club_id)));

create policy "read" on public.game_rosters for select to authenticated
  using (public.is_admin() or public.is_game_official(game_id) or team_id in (select public.my_team_ids()));
create policy "edit_insert" on public.game_rosters for insert to authenticated
  with check (public.can_edit_roster(game_id, team_id));
create policy "edit_update" on public.game_rosters for update to authenticated
  using (public.can_edit_roster(game_id, team_id)) with check (public.can_edit_roster(game_id, team_id));
create policy "edit_delete" on public.game_rosters for delete to authenticated
  using (public.can_edit_roster(game_id, team_id));

create policy "read" on public.game_team_staff for select to authenticated
  using (public.is_admin() or public.is_game_official(game_id) or team_id in (select public.my_team_ids()));
create policy "edit_insert" on public.game_team_staff for insert to authenticated
  with check (public.can_edit_roster(game_id, team_id));
create policy "edit_update" on public.game_team_staff for update to authenticated
  using (public.can_edit_roster(game_id, team_id)) with check (public.can_edit_roster(game_id, team_id));

-- Replace a team's whole game list (players + staff) in one step, so swapping jersey
-- numbers between two players works and a failed save never leaves half a list.
-- Runs as the caller: the RLS policies above still decide who may do it.
create function public.save_game_roster(
  p_game_id uuid, p_team_id uuid, p_players jsonb, p_head_coach text, p_assistant_coach text
) returns void language plpgsql security invoker set search_path = '' as $$
begin
  if not public.can_edit_roster(p_game_id, p_team_id) then
    raise exception 'Nu puteți modifica lista acestei echipe pentru acest meci';
  end if;
  if jsonb_array_length(p_players) > 12 then
    raise exception 'O echipă poate avea cel mult 12 jucători pe foaia de joc';
  end if;
  delete from public.game_rosters where game_id = p_game_id and team_id = p_team_id;
  insert into public.game_rosters (game_id, team_id, player_id, jersey_number, is_captain)
  select p_game_id, p_team_id, (e ->> 'player_id')::uuid, e ->> 'jersey_number',
         coalesce((e ->> 'is_captain')::boolean, false)
    from jsonb_array_elements(p_players) e;
  insert into public.game_team_staff (game_id, team_id, head_coach, assistant_coach, updated_by)
  values (p_game_id, p_team_id, nullif(trim(p_head_coach), ''), nullif(trim(p_assistant_coach), ''), auth.uid())
  on conflict (game_id, team_id) do update
    set head_coach = excluded.head_coach, assistant_coach = excluded.assistant_coach, updated_by = auth.uid();
end $$;
revoke execute on function public.save_game_roster(uuid, uuid, jsonb, text, text) from anon, public;
grant execute on function public.save_game_roster(uuid, uuid, jsonb, text, text) to authenticated;

grant select, insert, update, delete on public.players, public.player_teams, public.game_rosters, public.game_team_staff
  to authenticated;
grant select on public.player_transfers to authenticated;
grant usage on sequence public.player_licence_seq to authenticated;
