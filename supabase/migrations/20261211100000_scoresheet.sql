-- =============================================================================
-- Digital scoresheet (step 2).
--   * scoresheets: one per game (created when an official opens it, which also
--     locks the coaches' lists: games.scoresheet_started_at) or a practice sheet
--     (is_practice, no game) where officials learn the screen
--   * sheet_players: the players on the sheet. Copied from game_rosters when the
--     sheet is opened; the officials can add / renumber players on the sheet
--   * sheet_events: every action (basket, foul, time-out). The id comes from the
--     device, so a phone that lost signal can resend without duplicates. Any
--     action can be edited or deleted afterwards.
--   * any nominated referee / table official of the game (any position) keeps the
--     sheet, on any device: the server holds it, so another phone can continue
-- =============================================================================

create table public.scoresheets (
  id             uuid primary key default gen_random_uuid(),
  game_id        uuid unique references public.games (id) on delete cascade,
  is_practice    boolean not null default false,
  home_name      text not null,
  away_name      text not null,
  home_coach     text,
  home_assistant text,
  away_coach     text,
  away_assistant text,
  period         int not null default 1 check (period between 1 and 20),
  status         text not null default 'live' check (status in ('live', 'ended')),
  created_by     uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at     timestamptz not null default now(),
  ended_at       timestamptz,
  updated_at     timestamptz not null default now(),
  check ((game_id is null) = is_practice)
);

create table public.sheet_players (
  id            uuid primary key default gen_random_uuid(),
  sheet_id      uuid not null references public.scoresheets (id) on delete cascade,
  side          text not null check (side in ('home', 'away')),
  jersey_number text not null check (jersey_number ~ '^(00|[0-9]|[1-9][0-9])$'),
  name          text not null check (length(trim(name)) > 0),
  player_id     uuid references public.players (id) on delete set null,
  is_captain    boolean not null default false,
  is_starter    boolean not null default false,
  created_at    timestamptz not null default now()
);
create index on public.sheet_players (sheet_id);
create unique index sheet_players_jersey on public.sheet_players (sheet_id, side, jersey_number);
create unique index sheet_players_one_captain on public.sheet_players (sheet_id, side) where is_captain;

create table public.sheet_events (
  id              uuid primary key,
  sheet_id        uuid not null references public.scoresheets (id) on delete cascade,
  period          int not null check (period between 1 and 20),
  side            text not null check (side in ('home', 'away')),
  sheet_player_id uuid references public.sheet_players (id) on delete restrict,
  kind            text not null check (kind in ('score', 'foul', 'coach_foul', 'timeout')),
  points          int check (points in (1, 2, 3)),
  foul            text check (foul in ('P', 'DI', 'FL', 'T1', 'T2', 'D', 'C', 'B', 'BD')),
  free_throws     int check (free_throws between 0 and 3),
  at              timestamptz not null default now(),
  created_by      uuid references public.profiles (id) on delete set null default auth.uid(),
  updated_at      timestamptz not null default now(),
  check (
    (kind = 'score' and points is not null and sheet_player_id is not null and foul is null)
    or (kind = 'foul' and foul in ('P', 'DI', 'FL', 'T1', 'T2', 'D') and sheet_player_id is not null and points is null)
    or (kind = 'coach_foul' and foul in ('C', 'B', 'BD') and sheet_player_id is null and points is null)
    or (kind = 'timeout' and sheet_player_id is null and points is null and foul is null)
  )
);
create index on public.sheet_events (sheet_id, at);

-- -----------------------------------------------------------------------------
-- Who keeps a sheet: admins; for a game its nominated officials; a practice
-- sheet any referee / table official.
-- -----------------------------------------------------------------------------
create function public.can_keep_sheet(p_sheet_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_admin() or exists (
    select 1 from public.scoresheets s
     where s.id = p_sheet_id
       and ((s.is_practice and public.is_official())
            or (s.game_id is not null and public.is_game_official(s.game_id))));
$$;
revoke execute on function public.can_keep_sheet(uuid) from anon;

-- the player and the event must belong to the same sheet and side
create function public.check_sheet_event()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.sheet_player_id is not null and not exists (
    select 1 from public.sheet_players
     where id = new.sheet_player_id and sheet_id = new.sheet_id and side = new.side) then
    raise exception 'Jucătorul nu este pe foaia acestei echipe';
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger check_sheet_event before insert or update on public.sheet_events
  for each row execute function public.check_sheet_event();

create function public.check_sheet_player()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.name := trim(new.name);
  if tg_op = 'INSERT' and (select count(*) from public.sheet_players
                            where sheet_id = new.sheet_id and side = new.side) >= 12 then
    raise exception 'O echipă poate avea cel mult 12 jucători pe foaia de joc';
  end if;
  return new;
end $$;
create trigger check_sheet_player before insert or update on public.sheet_players
  for each row execute function public.check_sheet_player();

create function public.touch_scoresheet()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;
create trigger touch_scoresheet before update on public.scoresheets
  for each row execute function public.touch_scoresheet();

-- -----------------------------------------------------------------------------
-- RLS
-- -----------------------------------------------------------------------------
alter table public.scoresheets enable row level security;
alter table public.sheet_players enable row level security;
alter table public.sheet_events enable row level security;

create policy "read" on public.scoresheets for select to authenticated using (public.can_keep_sheet(id));
create policy "keep" on public.scoresheets for update to authenticated
  using (public.can_keep_sheet(id)) with check (public.can_keep_sheet(id));
create policy "delete_practice" on public.scoresheets for delete to authenticated
  using (is_practice and (created_by = auth.uid() or public.is_admin()));

create policy "read" on public.sheet_players for select to authenticated using (public.can_keep_sheet(sheet_id));
create policy "insert" on public.sheet_players for insert to authenticated with check (public.can_keep_sheet(sheet_id));
create policy "update" on public.sheet_players for update to authenticated
  using (public.can_keep_sheet(sheet_id)) with check (public.can_keep_sheet(sheet_id));
create policy "delete" on public.sheet_players for delete to authenticated using (public.can_keep_sheet(sheet_id));

create policy "read" on public.sheet_events for select to authenticated using (public.can_keep_sheet(sheet_id));
create policy "insert" on public.sheet_events for insert to authenticated with check (public.can_keep_sheet(sheet_id));
create policy "update" on public.sheet_events for update to authenticated
  using (public.can_keep_sheet(sheet_id)) with check (public.can_keep_sheet(sheet_id));
create policy "delete" on public.sheet_events for delete to authenticated using (public.can_keep_sheet(sheet_id));

grant select, update, delete on public.scoresheets to authenticated;
grant select, insert, update, delete on public.sheet_players, public.sheet_events to authenticated;

-- -----------------------------------------------------------------------------
-- Open the sheet of a game: copies the coaches' lists and locks them.
-- -----------------------------------------------------------------------------
create function public.open_scoresheet(p_game_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_game public.games;
  v_id uuid;
  v_home text;
  v_away text;
begin
  if not (public.is_admin() or public.is_game_official(p_game_id)) then
    raise exception 'Doar arbitrii și oficialii de masă nominalizați la meci pot deschide foaia de joc';
  end if;
  select id into v_id from public.scoresheets where game_id = p_game_id;
  if v_id is not null then
    return v_id;
  end if;
  select * into v_game from public.games where id = p_game_id;
  if v_game.home_team_id is null and v_game.home_external is null
     or v_game.away_team_id is null and v_game.away_external is null then
    raise exception 'Echipele meciului nu sunt încă stabilite';
  end if;
  select coalesce((select name from public.teams where id = v_game.home_team_id), v_game.home_external, v_game.home_label),
         coalesce((select name from public.teams where id = v_game.away_team_id), v_game.away_external, v_game.away_label)
    into v_home, v_away;

  insert into public.scoresheets (game_id, is_practice, home_name, away_name,
                                  home_coach, home_assistant, away_coach, away_assistant)
  values (p_game_id, false, v_home, v_away,
          (select head_coach from public.game_team_staff where game_id = p_game_id and team_id = v_game.home_team_id),
          (select assistant_coach from public.game_team_staff where game_id = p_game_id and team_id = v_game.home_team_id),
          (select head_coach from public.game_team_staff where game_id = p_game_id and team_id = v_game.away_team_id),
          (select assistant_coach from public.game_team_staff where game_id = p_game_id and team_id = v_game.away_team_id))
  returning id into v_id;

  insert into public.sheet_players (sheet_id, side, jersey_number, name, player_id, is_captain)
  select v_id, case when r.team_id = v_game.home_team_id then 'home' else 'away' end,
         r.jersey_number, p.last_name || ' ' || p.first_name, p.id, r.is_captain
    from public.game_rosters r
    join public.players p on p.id = r.player_id
   where r.game_id = p_game_id;

  update public.games set scoresheet_started_at = now() where id = p_game_id;
  return v_id;
end $$;
revoke execute on function public.open_scoresheet(uuid) from anon, public;
grant execute on function public.open_scoresheet(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- Add a player in a hurry (officials at the table, or the coach before the game):
-- only name and number. For a real team the player is also created in the club's
-- list, without a birth date; the club completes it later (that gives the licence).
-- -----------------------------------------------------------------------------
create function public.quick_new_player(p_team_id uuid, p_first text, p_last text, p_jersey text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_team record;
  v_id uuid;
begin
  if coalesce(trim(p_first), '') = '' or coalesce(trim(p_last), '') = '' then
    raise exception 'Completați numele și prenumele jucătorului';
  end if;
  select t.club_id, c.code into v_team
    from public.teams t join public.categories c on c.id = t.category_id where t.id = p_team_id;
  insert into public.players (first_name, last_name, gender, club_id, jersey_number, notes)
  values (p_first, p_last,
          case right(v_team.code, 1) when 'M' then 'M' when 'F' then 'F' end,
          v_team.club_id, nullif(p_jersey, ''), 'Adăugat la masa oficialilor – completați data nașterii')
  returning id into v_id;
  insert into public.player_teams (player_id, team_id) values (v_id, p_team_id) on conflict do nothing;
  return v_id;
end $$;
revoke execute on function public.quick_new_player(uuid, text, text, text) from anon, public, authenticated;

-- before the game: add to the game's list (anyone who may edit that list)
create function public.roster_quick_add(p_game_id uuid, p_team_id uuid, p_first text, p_last text, p_jersey text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
begin
  if not public.can_edit_roster(p_game_id, p_team_id) then
    raise exception 'Nu puteți modifica lista acestei echipe pentru acest meci';
  end if;
  if p_jersey !~ '^(00|[0-9]|[1-9][0-9])$' then
    raise exception 'Numărul de tricou trebuie să fie între 0 și 99 (sau 00)';
  end if;
  v_id := public.quick_new_player(p_team_id, p_first, p_last, p_jersey);
  insert into public.game_rosters (game_id, team_id, player_id, jersey_number, added_by)
  values (p_game_id, p_team_id, v_id, p_jersey, auth.uid());
  return v_id;
end $$;
revoke execute on function public.roster_quick_add(uuid, uuid, text, text, text) from anon, public;
grant execute on function public.roster_quick_add(uuid, uuid, text, text, text) to authenticated;

-- on the sheet (game already opened, or a practice sheet)
create function public.sheet_quick_add(p_sheet_id uuid, p_side text, p_first text, p_last text, p_jersey text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_sheet public.scoresheets;
  v_team uuid;
  v_player uuid;
  v_id uuid;
begin
  if not public.can_keep_sheet(p_sheet_id) then
    raise exception 'Nu puteți modifica această foaie de joc';
  end if;
  if coalesce(trim(p_first), '') = '' and coalesce(trim(p_last), '') = '' then
    raise exception 'Completați numele jucătorului';
  end if;
  select * into v_sheet from public.scoresheets where id = p_sheet_id;
  if not v_sheet.is_practice then
    select case when p_side = 'home' then home_team_id else away_team_id end into v_team
      from public.games where id = v_sheet.game_id;
    if v_team is not null then
      v_player := public.quick_new_player(v_team, p_first, p_last, p_jersey);
    end if;
  end if;
  insert into public.sheet_players (sheet_id, side, jersey_number, name, player_id)
  values (p_sheet_id, p_side, p_jersey, trim(coalesce(p_last, '') || ' ' || coalesce(p_first, '')), v_player)
  returning id into v_id;
  return v_id;
end $$;
revoke execute on function public.sheet_quick_add(uuid, text, text, text, text) from anon, public;
grant execute on function public.sheet_quick_add(uuid, text, text, text, text) to authenticated;

-- -----------------------------------------------------------------------------
-- End the game: the score is added up from the sheet and saved as the result
-- (standings and the public site update). Can be called again after corrections.
-- -----------------------------------------------------------------------------
create function public.end_scoresheet(p_sheet_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_sheet public.scoresheets;
  v_home int;
  v_away int;
begin
  if not public.can_keep_sheet(p_sheet_id) then
    raise exception 'Nu puteți modifica această foaie de joc';
  end if;
  select * into v_sheet from public.scoresheets where id = p_sheet_id;
  select coalesce(sum(points) filter (where side = 'home'), 0), coalesce(sum(points) filter (where side = 'away'), 0)
    into v_home, v_away
    from public.sheet_events where sheet_id = p_sheet_id and kind = 'score';
  if v_home = v_away then
    raise exception 'Scorul este egal (% – %): se joacă prelungire', v_home, v_away;
  end if;
  update public.scoresheets set status = 'ended', ended_at = now() where id = p_sheet_id;
  if v_sheet.game_id is not null then
    update public.games
       set status = 'played', home_score = v_home, away_score = v_away, result_by = auth.uid(), result_at = now()
     where id = v_sheet.game_id;
  end if;
end $$;
revoke execute on function public.end_scoresheet(uuid) from anon, public;
grant execute on function public.end_scoresheet(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- Practice sheet with two made-up teams, for officials to learn the screen.
-- -----------------------------------------------------------------------------
create function public.create_practice_sheet()
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  v_names text[] := array['Popa Andrei', 'Ionescu Mihai', 'Stan Vlad', 'Dumitru Radu', 'Marin Alex',
                          'Pop David', 'Rusu Matei', 'Moldovan Luca', 'Toma Ştefan', 'Sabău Eric'];
  v_names2 text[] := array['Kovács Bence', 'Lazăr Tudor', 'Nagy Ádám', 'Crișan Paul', 'Oltean Darius',
                           'Bota Sebastian', 'Muntean Rareș', 'Szabó Máté', 'Pașca Victor', 'Costea Mario'];
  i int;
begin
  if not (public.is_official() or public.is_admin()) then
    raise exception 'Doar arbitrii, oficialii de masă și administratorii pot crea un meci de test';
  end if;
  insert into public.scoresheets (is_practice, home_name, away_name, home_coach, away_coach)
  values (true, 'Echipa Albă (test)', 'Echipa Neagră (test)', 'Antrenor Alb', 'Antrenor Negru')
  returning id into v_id;
  for i in 1..10 loop
    insert into public.sheet_players (sheet_id, side, jersey_number, name, is_captain, is_starter)
    values (v_id, 'home', (i + 3)::text, v_names[i], i = 1, i <= 5),
           (v_id, 'away', (i + 3)::text, v_names2[i], i = 1, i <= 5);
  end loop;
  return v_id;
end $$;
revoke execute on function public.create_practice_sheet() from anon, public;
grant execute on function public.create_practice_sheet() to authenticated;
