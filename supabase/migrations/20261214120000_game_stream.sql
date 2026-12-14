-- Live stream link per game (99% YouTube). Set by whoever manages the game, the coaches /
-- club managers of either team, or the game's officials; shown publicly with the game.
alter table public.games
  add column stream_url text
  constraint games_stream_url_check check (stream_url ~ '^https://[^[:space:]]+$' and length(stream_url) <= 500);

create or replace function public.set_game_stream(p_game_id uuid, p_url text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  g public.games%rowtype;
  v_url text := nullif(btrim(coalesce(p_url, '')), '');
begin
  select * into g from public.games where id = p_game_id;
  if not found then raise exception 'Meciul nu există.'; end if;
  if not (public.can_manage_game_row(g.competition, g.group_id, g.region, g.home_team_id, g.away_team_id)
          or (g.home_team_id is not null and public.can_act_for_team(g.home_team_id))
          or (g.away_team_id is not null and public.can_act_for_team(g.away_team_id))
          or public.is_game_official(g.id)) then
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

create or replace view public.public_games as
select g.id,
       g.starts_at,
       g.competition,
       c.code  as category_code,
       c.name  as category_name,
       c.scope as category_scope,
       c.sort_order as category_sort,
       g.label,
       coalesce(h.name, g.home_external, g.home_label) as home_name,
       coalesce(a.name, g.away_external, g.away_label) as away_name,
       h.club_id as home_club_id,
       a.club_id as away_club_id,
       gy.name     as gym_name,
       gy.city     as gym_city,
       gy.address  as gym_address,
       gy.maps_url as gym_maps_url,
       g.group_id,
       gr.name as group_name,
       t.name  as tournament_name,
       (g.status <> 'scheduled') as is_done,
       g.status,
       g.home_score,
       g.away_score,
       g.home_team_id,
       g.away_team_id,
       g.home_label,
       g.away_label,
       t.number as tournament_number,
       g.stream_url
  from public.games g
  join public.categories c on c.id = g.category_id
  left join public.teams h on h.id = g.home_team_id
  left join public.teams a on a.id = g.away_team_id
  left join public.gyms gy on gy.id = g.gym_id
  left join public.groups gr on gr.id = g.group_id
  left join public.tournaments t on t.id = gr.tournament_id
 where g.competition in ('regional', 'national');
;
