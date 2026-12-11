-- Regions that do not use nominations in the app (SR6 at its head's request):
--  * every referee / table official of the region counts as an official of each of the region's games
--    (open and keep the scoresheet, see the lists and licences, coach documents);
--  * the officials' names are typed on the scoresheet and any of them signs any line (like a practice game);
--  * no nominations, unavailability or payments (Decont) for that region in the app.

create table public.region_settings (
  region      public.region primary key,
  nominations boolean not null default true,
  updated_at  timestamptz not null default now()
);
insert into public.region_settings (region, nominations) values ('SR5', true), ('SR6', false);

alter table public.region_settings enable row level security;
create policy "read" on public.region_settings for select to authenticated using (true);
create policy "master_update" on public.region_settings for update to authenticated
  using (public.is_master_admin()) with check (public.is_master_admin());

create function public.region_uses_nominations(p_region public.region)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select nominations from public.region_settings where region = p_region), true);
$$;
grant execute on function public.region_uses_nominations(public.region) to authenticated;

create function public.game_without_nominations(p_game_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select not public.region_uses_nominations(public.game_region(p_game_id))
                    where public.game_region(p_game_id) is not null), false);
$$;
revoke execute on function public.game_without_nominations(uuid) from anon;
grant execute on function public.game_without_nominations(uuid) to authenticated;

-- nominated (any position, not rejected), or — in a region without nominations — any referee /
-- table official of that region
create or replace function public.is_game_official(p_game_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.game_officials
                  where game_id = p_game_id and user_id = auth.uid() and status <> 'rejected')
      or (public.game_without_nominations(p_game_id)
          and exists (select 1 from public.profiles p
                       where p.id = auth.uid() and (p.is_referee or p.is_table_official)
                         and p.region = public.game_region(p_game_id)));
$$;

-- officials' names typed on the sheet (practice sheets and games without nominations), by position
alter table public.scoresheets add column official_names jsonb not null default '{}'::jsonb;

create function public.sheet_typed_officials(p_sheet_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select s.is_practice or public.game_without_nominations(s.game_id)
                     from public.scoresheets s where s.id = p_sheet_id), false);
$$;
revoke execute on function public.sheet_typed_officials(uuid) from anon;
grant execute on function public.sheet_typed_officials(uuid) to authenticated;

create function public.set_sheet_official_name(p_sheet_id uuid, p_role text, p_name text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_old text;
  v_new text := nullif(trim(coalesce(p_name, '')), '');
begin
  if p_role not in ('scorer', 'assistant_scorer', 'timekeeper', 'shot_clock', 'referee_1', 'referee_2', 'referee_3') then
    raise exception 'Poziție necunoscută';
  end if;
  if not (public.can_keep_sheet(p_sheet_id) and public.sheet_typed_officials(p_sheet_id)) then
    raise exception 'Numele oficialilor nu se pot completa pe această foaie';
  end if;
  if v_new is not null and length(v_new) > 80 then raise exception 'Nume prea lung'; end if;
  select official_names ->> p_role into v_old from public.scoresheets where id = p_sheet_id;
  update public.scoresheets
     set official_names = case when v_new is null then official_names - p_role
                               else official_names || jsonb_build_object(p_role, v_new) end
   where id = p_sheet_id;
  -- the line now names someone else: its signature no longer applies
  if v_old is distinct from v_new then
    delete from public.sheet_signatures where sheet_id = p_sheet_id and role = p_role;
  end if;
end $$;
revoke execute on function public.set_sheet_official_name(uuid, text, text) from anon, public;
grant execute on function public.set_sheet_official_name(uuid, text, text) to authenticated;

-- signing: on games without nominations any official keeping the sheet signs any line (after the end)
create or replace function public.sheet_sign_roles(p_sheet_id uuid)
returns text[] language plpgsql stable security definer set search_path = '' as $$
declare
  v_sheet public.scoresheets%rowtype;
  v_game  public.games%rowtype;
  v_roles text[] := '{}';
  v_all   text[] := array['scorer', 'assistant_scorer', 'timekeeper', 'shot_clock', 'referee_1', 'referee_2', 'referee_3'];
begin
  select * into v_sheet from public.scoresheets where id = p_sheet_id;
  if not found or auth.uid() is null then return v_roles; end if;

  if v_sheet.is_practice then
    if not public.can_keep_sheet(p_sheet_id) then return v_roles; end if;
    if v_sheet.status = 'live' then return array['coach_home', 'coach_away']; end if;
    return v_all;
  end if;

  select * into v_game from public.games where id = v_sheet.game_id;
  if v_sheet.status = 'live' then
    if v_game.home_team_id in (select public.my_team_ids()) then v_roles := array_append(v_roles, 'coach_home'); end if;
    if v_game.away_team_id in (select public.my_team_ids()) then v_roles := array_append(v_roles, 'coach_away'); end if;
  elsif public.game_without_nominations(v_sheet.game_id) then
    if public.can_keep_sheet(p_sheet_id) then v_roles := v_all; end if;
  else
    select coalesce(array_agg(distinct o.position::text), '{}') into v_roles
      from public.game_officials o
     where o.game_id = v_sheet.game_id and o.user_id = auth.uid() and o.status <> 'rejected'
       and o.position::text = any (v_all);
  end if;
  return v_roles;
end $$;
