-- Signatures on the digital scoresheet, drawn on the phone from each person's own account.
--  * coaches sign their team's list and starting five while the game is live (before tip-off);
--  * the table officials and referees sign after the game is ended, each for their own position.
-- Any change after signing removes the signatures it affects (they sign again).
-- Practice sheets: whoever keeps the sheet may sign every role, to try it out.

create table public.sheet_signatures (
  sheet_id  uuid not null references public.scoresheets (id) on delete cascade,
  role      text not null check (role in (
              'coach_home', 'coach_away',
              'scorer', 'assistant_scorer', 'timekeeper', 'shot_clock',
              'referee_1', 'referee_2', 'referee_3')),
  user_id   uuid references public.profiles (id) on delete set null,
  name      text not null,
  image     text not null check (image like 'data:image/png;base64,%' and length(image) < 300000),
  signed_at timestamptz not null default now(),
  primary key (sheet_id, role)
);

alter table public.sheet_signatures enable row level security;
create policy "read" on public.sheet_signatures for select to authenticated
  using (public.can_view_sheet(sheet_id));
-- writes only through sign_sheet / unsign_sheet and the triggers below

-- Roles the current user may sign now on this sheet.
create function public.sheet_sign_roles(p_sheet_id uuid)
returns text[] language plpgsql stable security definer set search_path = '' as $$
declare
  v_sheet public.scoresheets%rowtype;
  v_game  public.games%rowtype;
  v_roles text[] := '{}';
begin
  select * into v_sheet from public.scoresheets where id = p_sheet_id;
  if not found or auth.uid() is null then return v_roles; end if;

  if v_sheet.is_practice then
    if not public.can_keep_sheet(p_sheet_id) then return v_roles; end if;
    if v_sheet.status = 'live' then return array['coach_home', 'coach_away']; end if;
    return array['scorer', 'assistant_scorer', 'timekeeper', 'shot_clock', 'referee_1', 'referee_2', 'referee_3'];
  end if;

  select * into v_game from public.games where id = v_sheet.game_id;
  if v_sheet.status = 'live' then
    if v_game.home_team_id in (select public.my_team_ids()) then v_roles := array_append(v_roles, 'coach_home'); end if;
    if v_game.away_team_id in (select public.my_team_ids()) then v_roles := array_append(v_roles, 'coach_away'); end if;
  else
    select coalesce(array_agg(distinct o.position::text), '{}') into v_roles
      from public.game_officials o
     where o.game_id = v_sheet.game_id and o.user_id = auth.uid() and o.status <> 'rejected'
       and o.position::text in ('scorer', 'assistant_scorer', 'timekeeper', 'shot_clock', 'referee_1', 'referee_2', 'referee_3');
  end if;
  return v_roles;
end $$;
revoke execute on function public.sheet_sign_roles(uuid) from anon, public;
grant execute on function public.sheet_sign_roles(uuid) to authenticated;

create function public.sign_sheet(p_sheet_id uuid, p_role text, p_image text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_name text;
begin
  if not (p_role = any (public.sheet_sign_roles(p_sheet_id))) then
    raise exception 'Nu puteți semna acum în această calitate';
  end if;
  select nullif(trim(full_name), '') into v_name from public.profiles where id = auth.uid();
  insert into public.sheet_signatures (sheet_id, role, user_id, name, image)
  values (p_sheet_id, p_role, auth.uid(), coalesce(v_name, 'Fără nume'), p_image)
  on conflict (sheet_id, role) do update
    set user_id = excluded.user_id, name = excluded.name, image = excluded.image, signed_at = now();
end $$;
revoke execute on function public.sign_sheet(uuid, text, text) from anon, public;
grant execute on function public.sign_sheet(uuid, text, text) to authenticated;

-- withdraw one's own signature (admins: any)
create function public.unsign_sheet(p_sheet_id uuid, p_role text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from public.sheet_signatures
   where sheet_id = p_sheet_id and role = p_role and (user_id = auth.uid() or public.is_admin());
end $$;
revoke execute on function public.unsign_sheet(uuid, text) from anon, public;
grant execute on function public.unsign_sheet(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- A change after signing removes the signatures it affects
-- ---------------------------------------------------------------------------
create function public.drop_official_signatures(p_sheet_id uuid)
returns void language sql security definer set search_path = '' as $$
  delete from public.sheet_signatures
   where sheet_id = p_sheet_id and role not in ('coach_home', 'coach_away');
$$;
revoke execute on function public.drop_official_signatures(uuid) from anon, public, authenticated;

-- players: the team's list / starters / captain changed -> that coach signs again;
-- after the end, any change also removes the officials' signatures
create function public.sheet_players_unsign()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE'
     and new.jersey_number is not distinct from old.jersey_number
     and new.name is not distinct from old.name
     and new.player_id is not distinct from old.player_id
     and new.is_starter is not distinct from old.is_starter
     and new.is_captain is not distinct from old.is_captain
     and new.side is not distinct from old.side then
    return null; -- e.g. only "entered the game" was marked
  end if;
  if tg_op in ('UPDATE', 'DELETE') then
    delete from public.sheet_signatures where sheet_id = old.sheet_id and role = 'coach_' || old.side;
  end if;
  if tg_op in ('UPDATE', 'INSERT') then
    delete from public.sheet_signatures where sheet_id = new.sheet_id and role = 'coach_' || new.side;
  end if;
  if exists (select 1 from public.scoresheets s
              where s.id = coalesce(new.sheet_id, old.sheet_id) and s.status = 'ended') then
    perform public.drop_official_signatures(coalesce(new.sheet_id, old.sheet_id));
  end if;
  return null;
end $$;
create trigger sheet_players_unsign after insert or update or delete on public.sheet_players
  for each row execute function public.sheet_players_unsign();

-- actions changed after the end -> the officials sign again
create function public.sheet_events_unsign()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.scoresheets s
              where s.id = coalesce(new.sheet_id, old.sheet_id) and s.status = 'ended') then
    perform public.drop_official_signatures(coalesce(new.sheet_id, old.sheet_id));
  end if;
  return null;
end $$;
create trigger sheet_events_unsign after insert or update or delete on public.sheet_events
  for each row execute function public.sheet_events_unsign();

-- coach names changed -> that coach signs again; the game reopened -> the officials sign again
create function public.scoresheets_unsign()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.home_coach is distinct from old.home_coach or new.home_assistant is distinct from old.home_assistant then
    delete from public.sheet_signatures where sheet_id = new.id and role = 'coach_home';
  end if;
  if new.away_coach is distinct from old.away_coach or new.away_assistant is distinct from old.away_assistant then
    delete from public.sheet_signatures where sheet_id = new.id and role = 'coach_away';
  end if;
  if old.status = 'ended' and new.status <> 'ended' then
    perform public.drop_official_signatures(new.id);
  end if;
  return null;
end $$;
create trigger scoresheets_unsign after update on public.scoresheets
  for each row execute function public.scoresheets_unsign();
