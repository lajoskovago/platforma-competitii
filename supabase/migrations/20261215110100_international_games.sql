-- International games: standalone like national / friendly games (category, region, our team
-- against a free-text opponent, any gym, abroad too). No digital scoresheet or officials from
-- the platform; shown on the public site with their live stream link.

alter table public.games drop constraint games_competition_shape;
alter table public.games add constraint games_competition_shape
  check ((competition = 'regional' and group_id is not null)
      or (competition in ('national', 'friendly', 'international')
          and group_id is null and category_id is not null and region is not null));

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
 where g.competition in ('regional', 'national', 'international');

create or replace view public.public_teams as
select tm.id as team_id, tm.name as team_name, cl.id as club_id, cl.name as club_name, cl.city as club_city,
       c.code as category_code, c.name as category_name, c.scope as category_scope, c.sort_order as category_sort
  from public.teams tm
  join public.clubs cl on cl.id = tm.club_id
  join public.categories c on c.id = tm.category_id
 where exists (select 1 from public.group_teams gt where gt.team_id = tm.id)
    or exists (select 1 from public.games g
                where g.competition in ('regional', 'national', 'international') and tm.id in (g.home_team_id, g.away_team_id));
grant select on public.public_teams to anon, authenticated;
