-- Public live score fixes:
--   * a sheet that was opened and left "live" (no actions for 6 hours) is not shown as live, and a sheet
--     still "live" after the result was entered by hand is ignored: the game shows its final result
--   * the game page gets a box score: points, 1/2/3-point baskets and personal fouls per player

create or replace function public.sheet_is_active(p_sheet_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(g.status = 'scheduled'
                  and coalesce((select max(e.updated_at) from public.sheet_events e where e.sheet_id = s.id), s.created_at)
                      > now() - interval '6 hours', false)
    from public.scoresheets s join public.games g on g.id = s.game_id
   where s.id = p_sheet_id;
$$;
revoke execute on function public.sheet_is_active(uuid) from public;

-- the public sheet of a game: ended sheets, or live ones that are really being kept
create or replace function public.public_sheet_of(p_game_id uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select s.id from public.scoresheets s join public.games g on g.id = s.game_id
   where s.game_id = p_game_id and not s.is_practice and g.competition in ('regional', 'national')
     and (s.status = 'ended' or public.sheet_is_active(s.id));
$$;
revoke execute on function public.public_sheet_of(uuid) from public;

create or replace function public.public_live_games()
returns table (game_id uuid, sheet_status text, period int, home_points int, away_points int,
               home_fouls int, away_fouls int, quarters jsonb, last_event_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select s.game_id, s.status, s.period,
         coalesce((select sum(e.points) from public.sheet_events e where e.sheet_id = s.id and e.kind = 'score' and e.side = 'home'), 0)::int,
         coalesce((select sum(e.points) from public.sheet_events e where e.sheet_id = s.id and e.kind = 'score' and e.side = 'away'), 0)::int,
         (select count(*) from public.sheet_events e where e.sheet_id = s.id and e.kind = 'foul' and e.side = 'home' and e.period = s.period)::int,
         (select count(*) from public.sheet_events e where e.sheet_id = s.id and e.kind = 'foul' and e.side = 'away' and e.period = s.period)::int,
         coalesce((select jsonb_agg(jsonb_build_object('period', q.period, 'home', q.home, 'away', q.away) order by q.period)
                     from (select p.period,
                                  coalesce(sum(e.points) filter (where e.side = 'home'), 0) as home,
                                  coalesce(sum(e.points) filter (where e.side = 'away'), 0) as away
                             from generate_series(1, s.period) p(period)
                             left join public.sheet_events e on e.sheet_id = s.id and e.kind = 'score' and e.period = p.period
                            group by p.period) q), '[]'::jsonb),
         (select max(e.updated_at) from public.sheet_events e where e.sheet_id = s.id)
    from public.scoresheets s join public.games g on g.id = s.game_id
   where not s.is_practice and g.competition in ('regional', 'national')
     and ((s.status = 'live' and public.sheet_is_active(s.id))
          or (s.status = 'ended' and s.ended_at > now() - interval '3 hours'));
$$;

create or replace function public.public_game_live(p_game_id uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select case when sid is null then null else jsonb_build_object(
    'status', (select status from public.scoresheets where id = sid),
    'period', (select period from public.scoresheets where id = sid),
    'home', coalesce((select sum(points) from public.sheet_events where sheet_id = sid and kind = 'score' and side = 'home'), 0),
    'away', coalesce((select sum(points) from public.sheet_events where sheet_id = sid and kind = 'score' and side = 'away'), 0),
    'home_fouls', (select count(*) from public.sheet_events e join public.scoresheets s on s.id = e.sheet_id
                    where e.sheet_id = sid and e.kind = 'foul' and e.side = 'home' and e.period = s.period),
    'away_fouls', (select count(*) from public.sheet_events e join public.scoresheets s on s.id = e.sheet_id
                    where e.sheet_id = sid and e.kind = 'foul' and e.side = 'away' and e.period = s.period),
    'quarters', coalesce((select jsonb_agg(jsonb_build_object('period', q.period, 'home', q.home, 'away', q.away) order by q.period)
                 from (select p.period,
                              coalesce(sum(e.points) filter (where e.side = 'home'), 0) as home,
                              coalesce(sum(e.points) filter (where e.side = 'away'), 0) as away
                         from generate_series(1, (select period from public.scoresheets where id = sid)) p(period)
                         left join public.sheet_events e on e.sheet_id = sid and e.kind = 'score' and e.period = p.period
                        group by p.period) q), '[]'::jsonb),
    'feed', coalesce((select jsonb_agg(x order by x.at desc) from (
               select e.period, e.side, e.kind, e.points, e.at,
                      sp.jersey_number as nr, public.public_sheet_short_name(e.sheet_player_id) as name
                 from public.sheet_events e left join public.sheet_players sp on sp.id = e.sheet_player_id
                where e.sheet_id = sid and e.kind in ('score', 'timeout')
                order by e.at desc limit 40) x), '[]'::jsonb),
    -- box score: every player on the sheet with points, baskets by value and personal fouls
    'players', coalesce((select jsonb_agg(x order by x.side, x.sort, x.nr) from (
               select sp.side, sp.jersey_number as nr,
                      coalesce(nullif(regexp_replace(sp.jersey_number, '\D', '', 'g'), '')::int, 999) as sort,
                      public.public_sheet_short_name(sp.id) as name, sp.is_captain as captain, sp.is_starter as starter,
                      (sp.entered_period is not null or exists (select 1 from public.sheet_events e where e.sheet_player_id = sp.id)) as played,
                      coalesce(sum(e.points) filter (where e.kind = 'score'), 0)::int as points,
                      count(*) filter (where e.kind = 'score' and e.points = 1)::int as p1,
                      count(*) filter (where e.kind = 'score' and e.points = 2)::int as p2,
                      count(*) filter (where e.kind = 'score' and e.points = 3)::int as p3,
                      count(*) filter (where e.kind = 'foul')::int as fouls
                 from public.sheet_players sp
                 left join public.sheet_events e on e.sheet_player_id = sp.id
                where sp.sheet_id = sid
                group by sp.id) x), '[]'::jsonb)
  ) end
  from (select public.public_sheet_of(p_game_id) as sid) z;
$$;
