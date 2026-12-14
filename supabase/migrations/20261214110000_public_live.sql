-- Live games on the public site, from the digital scoresheet: score, quarter, team fouls, the score
-- of each quarter and the latest baskets. Players appear as number + short name ("A. Popescu").
-- Only sheets of real regional / national games (never practice or friendly ones).

create function public.public_sheet_short_name(p_sheet_player_id uuid)
returns text language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select left(trim(p.first_name), 1) || '. ' || trim(p.last_name)
       from public.sheet_players sp join public.players p on p.id = sp.player_id
      where sp.id = p_sheet_player_id),
    -- typed on the sheet as "Last First": initial of the first name + last name
    (select case when position(' ' in trim(sp.name)) > 0
                 then left(trim(split_part(trim(sp.name), ' ', 2)), 1) || '. ' || split_part(trim(sp.name), ' ', 1)
                 else trim(sp.name) end
       from public.sheet_players sp where sp.id = p_sheet_player_id));
$$;
revoke execute on function public.public_sheet_short_name(uuid) from public;

-- the public sheet of a game (null for practice, friendly or games without a sheet)
create function public.public_sheet_of(p_game_id uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select s.id from public.scoresheets s join public.games g on g.id = s.game_id
   where s.game_id = p_game_id and not s.is_practice and g.competition in ('regional', 'national');
$$;
revoke execute on function public.public_sheet_of(uuid) from public;

-- games being played now (and those that ended in the last 3 hours), with the live score
create function public.public_live_games()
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
     and (s.status = 'live' or (s.status = 'ended' and s.ended_at > now() - interval '3 hours'));
$$;
revoke execute on function public.public_live_games() from public;
grant execute on function public.public_live_games() to anon, authenticated;

-- one game's sheet for its public page: live score + quarters (any status) and the baskets / time-outs
create function public.public_game_live(p_game_id uuid)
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
                order by e.at desc limit 40) x), '[]'::jsonb)
  ) end
  from (select public.public_sheet_of(p_game_id) as sid) z;
$$;
revoke execute on function public.public_game_live(uuid) from public;
grant execute on function public.public_game_live(uuid) to anon, authenticated;
