-- Which region's officials work a game is decided by where it is played: the region of the group's
-- confirmed host club (groups may play outside their own region, and mixed SR5/SR6 groups have none);
-- games outside groups (national, friendly): the home team's club; otherwise the game's own region.

create or replace function public.game_officials_region(p_game_id uuid)
returns public.region language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select c.region from public.games g
       join public.hosting_proposals hp on hp.group_id = g.group_id and hp.status = 'confirmed'
       join public.teams t on t.id = hp.team_id
       join public.clubs c on c.id = t.club_id
      where g.id = p_game_id and c.region is not null
      order by hp.updated_at desc limit 1),
    (select c.region from public.games g
       join public.teams t on t.id = g.home_team_id
       join public.clubs c on c.id = t.club_id
      where g.id = p_game_id and g.group_id is null),
    public.game_region(p_game_id),
    (select c.region from public.games g
       join public.teams t on t.id = g.home_team_id
       join public.clubs c on c.id = t.club_id
      where g.id = p_game_id));
$$;
revoke execute on function public.game_officials_region(uuid) from anon;
grant execute on function public.game_officials_region(uuid) to authenticated;

create or replace function public.game_without_nominations(p_game_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select not public.region_uses_nominations(r)
                     from (select public.game_officials_region(p_game_id) as r) x
                    where r is not null), false);
$$;

create or replace function public.is_game_official(p_game_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.game_officials
                  where game_id = p_game_id and user_id = auth.uid() and status <> 'rejected')
      or (public.game_without_nominations(p_game_id)
          and exists (select 1 from public.profiles p
                       where p.id = auth.uid() and (p.is_referee or p.is_table_official)
                         and p.region = public.game_officials_region(p_game_id)));
$$;
