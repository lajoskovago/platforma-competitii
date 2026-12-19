-- Coaches confirm and sign their game list before the game. Once signed (and unchanged), the
-- coaches can no longer edit it; table officials / referees / admins still can, and any change
-- makes the signature invalid (the coach signs again). When the game starts on the digital
-- scoresheet, a valid signature is copied onto the sheet's coach line.

-- What the coach confirms: players, numbers, captain, starting five and the coaches' names.
create or replace function public.roster_fingerprint(p_game_id uuid, p_team_id uuid)
returns text language sql stable security definer set search_path = '' as $$
  select md5(
    coalesce((select string_agg(r.player_id::text || ':' || r.jersey_number || ':' || r.is_captain::text || ':' || r.is_starter::text,
                                ',' order by r.player_id)
                from public.game_rosters r where r.game_id = p_game_id and r.team_id = p_team_id), '')
    || '|' || coalesce((select coalesce(head_coach, '') || '|' || coalesce(assistant_coach, '')
                          from public.game_team_staff where game_id = p_game_id and team_id = p_team_id), ''));
$$;
revoke execute on function public.roster_fingerprint(uuid, uuid) from anon, public;

create table public.game_roster_signatures (
  game_id     uuid not null references public.games (id) on delete cascade,
  team_id     uuid not null references public.teams (id) on delete cascade,
  user_id     uuid references public.profiles (id) on delete set null,
  name        text not null,
  image       text not null check (image like 'data:image/png;base64,%' and length(image) < 300000),
  fingerprint text not null,
  signed_at   timestamptz not null default now(),
  primary key (game_id, team_id)
);
alter table public.game_roster_signatures enable row level security;
create policy "read" on public.game_roster_signatures for select to authenticated
  using (public.can_view_game(game_id));

-- A list or coaches changed after signing: the signature is removed (checked at the end of the
-- transaction, so saving the very same list again keeps it).
create or replace function public.roster_signature_check()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_game uuid := coalesce(new.game_id, old.game_id);
  v_team uuid := coalesce(new.team_id, old.team_id);
begin
  delete from public.game_roster_signatures s
   where s.game_id = v_game and s.team_id = v_team
     and s.fingerprint <> public.roster_fingerprint(v_game, v_team);
  return null;
end $$;
create constraint trigger roster_signature_check after insert or update or delete on public.game_rosters
  deferrable initially deferred for each row execute function public.roster_signature_check();
create constraint trigger roster_signature_check after insert or update or delete on public.game_team_staff
  deferrable initially deferred for each row execute function public.roster_signature_check();

-- Signed and unchanged since: the list is confirmed.
create or replace function public.roster_signed(p_game_id uuid, p_team_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.game_roster_signatures s
                  where s.game_id = p_game_id and s.team_id = p_team_id
                    and s.fingerprint = public.roster_fingerprint(p_game_id, p_team_id));
$$;
revoke execute on function public.roster_signed(uuid, uuid) from anon, public;
grant execute on function public.roster_signed(uuid, uuid) to authenticated;

-- Coaches: only before the start and before they signed. Officials / admins: always.
create or replace function public.can_edit_roster(p_game_id uuid, p_team_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_admin()
      or public.is_game_official(p_game_id)
      or (p_team_id in (select public.my_team_ids())
          and (select scoresheet_started_at is null from public.games where id = p_game_id)
          and not public.roster_signed(p_game_id, p_team_id));
$$;

-- The coach (or club manager) of the team signs the saved list: 5 starters required.
create or replace function public.sign_game_roster(p_game_id uuid, p_team_id uuid, p_image text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_name text;
begin
  if p_team_id not in (select public.my_team_ids()) then
    raise exception 'Doar antrenorii echipei pot semna lista';
  end if;
  if (select scoresheet_started_at from public.games where id = p_game_id) is not null then
    raise exception 'Meciul a început: semnătura se dă acum pe foaia de joc';
  end if;
  if public.roster_signed(p_game_id, p_team_id) then
    raise exception 'Lista este deja semnată';
  end if;
  if (select count(*) from public.game_rosters where game_id = p_game_id and team_id = p_team_id and is_starter) <> 5 then
    raise exception 'Alegeți cei 5 de start înainte de a semna lista';
  end if;
  if p_image not like 'data:image/png;base64,%' then
    raise exception 'Desenați semnătura';
  end if;
  select coalesce(nullif(trim(head_coach), ''), null) into v_name
    from public.game_team_staff where game_id = p_game_id and team_id = p_team_id;
  if v_name is null then
    select nullif(trim(full_name), '') into v_name from public.profiles where id = auth.uid();
  end if;
  insert into public.game_roster_signatures (game_id, team_id, user_id, name, image, fingerprint)
  values (p_game_id, p_team_id, auth.uid(), coalesce(v_name, 'Antrenor'), p_image,
          public.roster_fingerprint(p_game_id, p_team_id))
  on conflict (game_id, team_id) do update
    set user_id = excluded.user_id, name = excluded.name, image = excluded.image,
        fingerprint = excluded.fingerprint, signed_at = now();
end $$;
revoke execute on function public.sign_game_roster(uuid, uuid, text) from anon, public;
grant execute on function public.sign_game_roster(uuid, uuid, text) to authenticated;

create or replace function public.open_scoresheet(p_game_id uuid, p_period_minutes int default 10)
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

  -- coaches who confirmed and signed their list before the game: the signature goes onto the sheet
  insert into public.sheet_signatures (sheet_id, role, user_id, name, image, signed_at)
  select v_id, case when s.team_id = v_game.home_team_id then 'coach_home' else 'coach_away' end,
         s.user_id, s.name, s.image, s.signed_at
    from public.game_roster_signatures s
   where s.game_id = p_game_id and s.team_id in (v_game.home_team_id, v_game.away_team_id)
     and s.fingerprint = public.roster_fingerprint(p_game_id, s.team_id);

  update public.games set scoresheet_started_at = now() where id = p_game_id;
  return v_id;
end $$;
