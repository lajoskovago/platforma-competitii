-- =============================================================================
-- Player lists for games that are not on the platform (national tournaments,
-- games abroad, friendlies nobody added), plus the FRB licence number.
--   * players.frb_licence: the federation's licence ("legitimație"), filled in by the
--     club; printed on the lists next to our own generated licence
--   * team_lists: one list per game a team plays, typed in by its coach / club
--     (opponent, date, place, competition, coaches); kept as history
--   * team_list_players: the (max 12) players of a list, number and captain
--   Who: the team's coaches and club managers (my_team_ids) and admins.
-- =============================================================================

alter table public.players add column frb_licence text
  check (frb_licence is null or length(trim(frb_licence)) between 1 and 30);

create table public.team_lists (
  id              uuid primary key default gen_random_uuid(),
  team_id         uuid not null references public.teams (id) on delete cascade,
  opponent        text not null check (length(trim(opponent)) > 0),
  competition     text,
  game_date       date not null,
  game_time       time,
  place           text,
  head_coach      text,
  assistant_coach text,
  created_by      uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index on public.team_lists (team_id, game_date desc);

create table public.team_list_players (
  list_id       uuid not null references public.team_lists (id) on delete cascade,
  player_id     uuid not null references public.players (id) on delete restrict,
  jersey_number text not null check (jersey_number ~ '^(00|[0-9]|[1-9][0-9])$'),
  is_captain    boolean not null default false,
  primary key (list_id, player_id)
);
create unique index team_list_players_jersey on public.team_list_players (list_id, jersey_number);
create unique index team_list_players_one_captain on public.team_list_players (list_id) where is_captain;
create index on public.team_list_players (player_id);

create function public.can_edit_team_list(p_team_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_admin() or p_team_id in (select public.my_team_ids());
$$;
revoke execute on function public.can_edit_team_list(uuid) from anon, public;
grant execute on function public.can_edit_team_list(uuid) to authenticated;

create function public.team_list_before_write()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.opponent := trim(new.opponent);
  new.competition := nullif(trim(new.competition), '');
  new.place := nullif(trim(new.place), '');
  new.head_coach := nullif(trim(new.head_coach), '');
  new.assistant_coach := nullif(trim(new.assistant_coach), '');
  if tg_op = 'UPDATE' then
    if new.team_id is distinct from old.team_id then
      raise exception 'Lista nu se poate muta la altă echipă';
    end if;
    new.updated_at := now();
  end if;
  return new;
end $$;
create trigger team_list_before_write before insert or update on public.team_lists
  for each row execute function public.team_list_before_write();

create function public.check_team_list_player()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select club_id from public.players where id = new.player_id)
     is distinct from (select t.club_id from public.team_lists l join public.teams t on t.id = l.team_id
                        where l.id = new.list_id) then
    raise exception 'Jucătorul nu este al clubului acestei echipe';
  end if;
  if tg_op = 'INSERT' and (select count(*) from public.team_list_players where list_id = new.list_id) >= 12 then
    raise exception 'O listă poate avea cel mult 12 jucători';
  end if;
  return new;
end $$;
create trigger check_team_list_player before insert or update on public.team_list_players
  for each row execute function public.check_team_list_player();

alter table public.team_lists enable row level security;
alter table public.team_list_players enable row level security;

create policy "team" on public.team_lists for all to authenticated
  using (public.can_edit_team_list(team_id)) with check (public.can_edit_team_list(team_id));
create policy "team" on public.team_list_players for all to authenticated
  using (public.can_edit_team_list((select team_id from public.team_lists where id = list_id)))
  with check (public.can_edit_team_list((select team_id from public.team_lists where id = list_id)));

grant select, insert, update, delete on public.team_lists, public.team_list_players to authenticated;

-- Replace a list's players in one step (swapping numbers works, no half-saved lists).
-- Runs as the caller: the policies above decide who may do it.
create function public.save_team_list_players(p_list_id uuid, p_players jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  if not exists (select 1 from public.team_lists where id = p_list_id) then
    raise exception 'Lista nu există sau nu aveți acces la ea';
  end if;
  if jsonb_array_length(p_players) > 12 then
    raise exception 'O listă poate avea cel mult 12 jucători';
  end if;
  delete from public.team_list_players where list_id = p_list_id;
  insert into public.team_list_players (list_id, player_id, jersey_number, is_captain)
  select p_list_id, (e ->> 'player_id')::uuid, e ->> 'jersey_number', coalesce((e ->> 'is_captain')::boolean, false)
    from jsonb_array_elements(p_players) e;
  update public.team_lists set updated_at = now() where id = p_list_id;
end $$;
revoke execute on function public.save_team_list_players(uuid, jsonb) from anon, public;
grant execute on function public.save_team_list_players(uuid, jsonb) to authenticated;
