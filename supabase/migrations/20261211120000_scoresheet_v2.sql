-- =============================================================================
-- Scoresheet, second round (decisions of 2026-12-11):
--   * the coach picks the 12 and the starting five on the same list; both can be
--     changed until the officials press "Începe meciul" (open_scoresheet), which
--     copies the list onto the sheet and locks it
--   * quarter length is set when the game starts (no fixed rule)
--   * "player in": starters are in from the 1st quarter; others are marked when they
--     enter (by the scorer, or automatically with their first action)
--   * the minute of the quarter is written for every time-out
--   * coaches and club managers of both teams can follow the sheet (read only) and
--     download it; the public cannot
-- =============================================================================

alter table public.game_rosters add column is_starter boolean not null default false;
alter table public.scoresheets add column period_minutes int not null default 10 check (period_minutes between 1 and 20);
alter table public.sheet_players add column entered_period int check (entered_period between 1 and 20);
alter table public.sheet_events add column minute int check (minute between 0 and 20);

-- the list with the starting five; at most 5 starters
create or replace function public.save_game_roster(
  p_game_id uuid, p_team_id uuid, p_players jsonb, p_head_coach text, p_assistant_coach text
) returns void language plpgsql security invoker set search_path = '' as $$
begin
  if not public.can_edit_roster(p_game_id, p_team_id) then
    raise exception 'Nu puteți modifica lista acestei echipe pentru acest meci';
  end if;
  if jsonb_array_length(p_players) > 12 then
    raise exception 'O echipă poate avea cel mult 12 jucători pe foaia de joc';
  end if;
  if (select count(*) from jsonb_array_elements(p_players) e where coalesce((e ->> 'is_starter')::boolean, false)) > 5 then
    raise exception 'Cel mult 5 jucători de start';
  end if;
  delete from public.game_rosters where game_id = p_game_id and team_id = p_team_id;
  insert into public.game_rosters (game_id, team_id, player_id, jersey_number, is_captain, is_starter)
  select p_game_id, p_team_id, (e ->> 'player_id')::uuid, e ->> 'jersey_number',
         coalesce((e ->> 'is_captain')::boolean, false), coalesce((e ->> 'is_starter')::boolean, false)
    from jsonb_array_elements(p_players) e;
  insert into public.game_team_staff (game_id, team_id, head_coach, assistant_coach, updated_by)
  values (p_game_id, p_team_id, nullif(trim(p_head_coach), ''), nullif(trim(p_assistant_coach), ''), auth.uid())
  on conflict (game_id, team_id) do update
    set head_coach = excluded.head_coach, assistant_coach = excluded.assistant_coach, updated_by = auth.uid();
end $$;

-- "Începe meciul": copies the lists (with the starting five) and locks them
drop function public.open_scoresheet(uuid);
create function public.open_scoresheet(p_game_id uuid, p_period_minutes int default 10)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_game public.games;
  v_id uuid;
  v_home text;
  v_away text;
begin
  if not (public.is_admin() or public.is_game_official(p_game_id)) then
    raise exception 'Doar arbitrii și oficialii de masă nominalizați la meci pot începe foaia de joc';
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

  insert into public.scoresheets (game_id, is_practice, home_name, away_name, period_minutes,
                                  home_coach, home_assistant, away_coach, away_assistant)
  values (p_game_id, false, v_home, v_away, coalesce(p_period_minutes, 10),
          (select head_coach from public.game_team_staff where game_id = p_game_id and team_id = v_game.home_team_id),
          (select assistant_coach from public.game_team_staff where game_id = p_game_id and team_id = v_game.home_team_id),
          (select head_coach from public.game_team_staff where game_id = p_game_id and team_id = v_game.away_team_id),
          (select assistant_coach from public.game_team_staff where game_id = p_game_id and team_id = v_game.away_team_id))
  returning id into v_id;

  insert into public.sheet_players (sheet_id, side, jersey_number, name, player_id, is_captain, is_starter, entered_period)
  select v_id, case when r.team_id = v_game.home_team_id then 'home' else 'away' end,
         r.jersey_number, p.last_name || ' ' || p.first_name, p.id, r.is_captain, r.is_starter,
         case when r.is_starter then 1 end
    from public.game_rosters r
    join public.players p on p.id = r.player_id
   where r.game_id = p_game_id;

  update public.games set scoresheet_started_at = now() where id = p_game_id;
  return v_id;
end $$;
revoke execute on function public.open_scoresheet(uuid, int) from anon, public;
grant execute on function public.open_scoresheet(uuid, int) to authenticated;

-- a starter is in the game from the 1st quarter
create or replace function public.check_sheet_player()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.name := trim(new.name);
  if tg_op = 'INSERT' and (select count(*) from public.sheet_players
                            where sheet_id = new.sheet_id and side = new.side) >= 12 then
    raise exception 'O echipă poate avea cel mult 12 jucători pe foaia de joc';
  end if;
  if new.is_starter and (tg_op = 'INSERT' or not old.is_starter)
     and (select count(*) from public.sheet_players
           where sheet_id = new.sheet_id and side = new.side and is_starter and id <> new.id) >= 5 then
    raise exception 'Echipa are deja 5 jucători de start: scoateți întâi pe unul dintre ei';
  end if;
  if new.is_starter then
    new.entered_period := 1;
  elsif tg_op = 'UPDATE' and old.is_starter then
    -- no longer a starter (officials corrected the list): in the game from the first action, if any
    new.entered_period := (select min(period) from public.sheet_events where sheet_player_id = new.id);
  end if;
  return new;
end $$;

-- a player with an action has played: mark the entry (if the scorer forgot)
create function public.mark_player_in()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.sheet_player_id is not null then
    update public.sheet_players
       set entered_period = least(coalesce(entered_period, new.period), new.period)
     where id = new.sheet_player_id and (entered_period is null or entered_period > new.period);
  end if;
  return null;
end $$;
create trigger mark_player_in after insert or update on public.sheet_events
  for each row execute function public.mark_player_in();

-- who may look at a sheet: those who keep it, plus the coaches / club managers of both teams
create function public.can_view_sheet(p_sheet_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.can_keep_sheet(p_sheet_id) or exists (
    select 1 from public.scoresheets s join public.games g on g.id = s.game_id
     where s.id = p_sheet_id
       and (g.home_team_id in (select public.my_team_ids()) or g.away_team_id in (select public.my_team_ids())));
$$;
revoke execute on function public.can_view_sheet(uuid) from anon;

drop policy "read" on public.scoresheets;
drop policy "read" on public.sheet_players;
drop policy "read" on public.sheet_events;
create policy "read" on public.scoresheets for select to authenticated using (public.can_view_sheet(id));
create policy "read" on public.sheet_players for select to authenticated using (public.can_view_sheet(sheet_id));
create policy "read" on public.sheet_events for select to authenticated using (public.can_view_sheet(sheet_id));

-- practice sheet: starters already in, 10-minute quarters
create or replace function public.create_practice_sheet()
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
  insert into public.scoresheets (is_practice, home_name, away_name, home_coach, away_coach, period_minutes)
  values (true, 'Echipa Albă (test)', 'Echipa Neagră (test)', 'Antrenor Alb', 'Antrenor Negru', 10)
  returning id into v_id;
  for i in 1..10 loop
    insert into public.sheet_players (sheet_id, side, jersey_number, name, is_captain, is_starter)
    values (v_id, 'home', (i + 3)::text, v_names[i], i = 1, i <= 5),
           (v_id, 'away', (i + 3)::text, v_names2[i], i = 1, i <= 5);
  end loop;
  return v_id;
end $$;
