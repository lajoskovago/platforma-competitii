-- "Transmisiuni video": adds live-stream links to the organiser's games, optionally only in one city
-- (e.g. a local volunteer who films the games in Sighetu Marmației).

-- Fix: city_key mapped the Romanian letters one position off (ț became s), so
-- "Sighetu Marmației" did not match "Sighetu Marmatiei": city-limited nominations were refused.
create or replace function public.city_key(p text)
returns text language sql immutable set search_path = '' as $$
  select nullif(regexp_replace(translate(lower(btrim(coalesce(p, ''))), 'ăâîșşțţ', 'aaisstt'), '[-\s]+', ' ', 'g'), '');
$$;

alter table public.organiser_roles drop constraint organiser_roles_check;
alter table public.organiser_roles add constraint organiser_roles_check
  check (city is null or role in ('nominations_table', 'stream_editor'));

create or replace function public.grant_organiser_role(
  p_user uuid, p_organiser text, p_role public.organiser_role, p_city text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  v_city text := nullif(btrim(coalesce(p_city, '')), '');
begin
  if not public.can_manage_organiser(p_organiser) then
    raise exception 'Nu puteți acorda roluri în acest organizator';
  end if;
  -- nobody grants a role at their own level or above: organiser admins only by the owner
  if p_role = 'organiser_admin' and not public.is_master_admin() then
    raise exception 'Doar proprietarul platformei numește administratori de organizator';
  end if;
  if p_role not in ('nominations_table', 'stream_editor') then v_city := null; end if;

  insert into public.organiser_roles (organiser, user_id, role, city, granted_by)
  values (p_organiser, p_user, p_role, v_city, auth.uid())
  on conflict (organiser, user_id, role) do update set city = excluded.city, granted_by = excluded.granted_by, granted_at = now()
  returning id into v_id;

  insert into public.role_changes (actor_id, actor_name, target_id, target_name, organiser, role, action, city)
  select auth.uid(), (select full_name from public.profiles where id = auth.uid()),
         p_user, (select full_name from public.profiles where id = p_user), p_organiser, p_role::text, 'grant', v_city;
  return v_id;
end;
$$;

-- Has a "Transmisiuni video" role for this game: same organiser (region of the officials, as for
-- nominations) and, when the role has a city, a game in that city.
create or replace function public.can_stream_game(p_game_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  with g as (
    select coalesce(public.game_officials_region(ga.id), public.game_region(ga.id))::text as region, gy.city
      from public.games ga left join public.gyms gy on gy.id = ga.gym_id
     where ga.id = p_game_id
  )
  select exists (
    select 1 from g join public.organiser_roles r on r.user_id = auth.uid()
     where r.role = 'stream_editor'
       and (g.region is null or r.organiser = g.region)
       and (r.city is null or public.city_key(r.city) = public.city_key(g.city)));
$$;
revoke execute on function public.can_stream_game(uuid) from public, anon;
grant execute on function public.can_stream_game(uuid) to authenticated;

-- Stream editors see the organiser's national / friendly / international games in the app.
create or replace function public.can_view_game_row(
  p_competition public.game_competition, p_group_id uuid, p_region public.region, p_home uuid, p_away uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select case
    when p_competition = 'regional' then public.can_view_group(p_group_id)
    else public.is_master_admin()
      or (p_region is not null and (public.can_admin_region(p_region) or public.can_nominate_region(p_region)))
      or (p_region is not null and public.has_organiser_role(p_region::text, array['stream_editor']::public.organiser_role[]))
      or ((public.is_admin() or public.is_official()) and public.my_region() = p_region)
      or p_home in (select public.my_team_ids())
      or p_away in (select public.my_team_ids())
  end;
$$;

create or replace function public.set_game_stream(p_game_id uuid, p_url text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  g public.games%rowtype;
  v_url text := nullif(btrim(coalesce(p_url, '')), '');
begin
  select * into g from public.games where id = p_game_id;
  if not found then raise exception 'Meciul nu există.'; end if;
  if not (public.can_manage_game_row(g.competition, g.group_id, g.region, g.home_team_id, g.away_team_id)
          or public.can_stream_game(g.id)
          or (g.home_team_id is not null and public.can_act_for_team(g.home_team_id))
          or (g.away_team_id is not null and public.can_act_for_team(g.away_team_id))) then
    raise exception 'Nu puteți modifica transmisiunea acestui meci.';
  end if;
  if v_url is not null and v_url !~ '^https://[^[:space:]]+$' then
    raise exception 'Linkul trebuie să înceapă cu https://';
  end if;
  update public.games set stream_url = v_url where id = p_game_id;
end;
$$;
revoke all on function public.set_game_stream(uuid, text) from public, anon;
grant execute on function public.set_game_stream(uuid, text) to authenticated;
