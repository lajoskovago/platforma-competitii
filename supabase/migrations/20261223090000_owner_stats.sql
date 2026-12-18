-- =============================================================================
-- Owner dashboard: platform usage in one call (platform owner only).
-- Counts only, no personal data. Organiser of a game: Național for national /
-- international games, otherwise the region (SR5, SR6).
-- =============================================================================

create or replace function public.owner_stats(p_since date)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v jsonb;
begin
  if not public.is_master_admin() then
    raise exception 'not allowed';
  end if;

  with
  g as (
    select g.*,
           case when g.competition in ('national', 'international') then 'Național' else coalesce(g.region::text, '—') end as org,
           exists (select 1 from public.scoresheets s where s.game_id = g.id and not s.is_practice and s.status = 'ended') as digital
      from public.games g
     where g.starts_at >= p_since
  ),
  weeks as (
    select generate_series(date_trunc('week', now()) - interval '11 weeks', date_trunc('week', now()), interval '1 week') as wk
  )
  select jsonb_build_object(
    'users', jsonb_build_object(
      'total',          (select count(*) from public.profiles),
      'active30',       (select count(*) from auth.users where last_sign_in_at > now() - interval '30 days'),
      'active7',        (select count(*) from auth.users where last_sign_in_at > now() - interval '7 days'),
      'new30',          (select count(*) from public.profiles where created_at > now() - interval '30 days'),
      'coaches',        (select count(distinct user_id) from public.team_coaches),
      'club_managers',  (select count(distinct user_id) from public.club_managers),
      'referees',       (select count(*) from public.profiles where is_referee),
      'table_officials',(select count(*) from public.profiles where is_table_official),
      'terms_current',  (select count(*) from public.profiles where terms_version is not null)
    ),
    'clubs',   (select count(*) from public.clubs),
    'teams',   (select count(*) from public.teams),
    'players', jsonb_build_object(
      'total',    (select count(*) from public.players),
      'consent',  (select count(distinct player_id) from public.player_consents where revoked_at is null),
      'licence',  (select count(*) from public.players where frb_licence_file is not null or frb_eid_url is not null),
      'birth',    (select count(*) from public.players where birth_date is not null),
      'on_team',  (select count(distinct player_id) from public.player_teams)
    ),
    'games', jsonb_build_object(
      'total',    (select count(*) from g),
      'played',   (select count(*) from g where status <> 'scheduled'),
      'upcoming', (select count(*) from g where status = 'scheduled' and starts_at > now()),
      'digital',  (select count(*) from g where digital),
      'streams',  (select count(*) from g where stream_url is not null)
    ),
    'by_org', coalesce((
      select jsonb_agg(jsonb_build_object('org', org, 'played', played, 'digital', digital, 'total', total) order by org)
        from (select org, count(*) total, count(*) filter (where status <> 'scheduled') played, count(*) filter (where digital) digital
                from g group by org) x), '[]'::jsonb),
    'weekly', (
      select jsonb_agg(jsonb_build_object(
               'week', to_char(w.wk, 'YYYY-MM-DD'),
               'played', (select count(*) from public.games x where x.status <> 'scheduled'
                            and x.starts_at >= w.wk and x.starts_at < w.wk + interval '1 week'),
               'digital', (select count(*) from public.scoresheets s where not s.is_practice and s.status = 'ended'
                            and s.ended_at >= w.wk and s.ended_at < w.wk + interval '1 week'),
               'new_users', (select count(*) from public.profiles p where p.created_at >= w.wk and p.created_at < w.wk + interval '1 week'))
             order by w.wk)
        from weeks w),
    'practice_sheets', (select count(*) from public.scoresheets where is_practice),
    'team_lists',      (select count(*) from public.team_lists where created_at >= p_since),
    'fans', jsonb_build_object(
      'devices',      (select count(*) from public.team_follows),
      'follows',      (select coalesce(sum(cardinality(team_ids)), 0) from public.team_follows),
      'active30',     (select count(*) from public.team_follows where coalesce(last_used_at, updated_at) > now() - interval '30 days'),
      'app_devices',  (select count(*) from public.push_subscriptions)
    ),
    'news',      (select count(*) from public.news where published and published_at >= p_since),
    'quiz',      (select count(*) from public.quiz_attempts where submitted_at is not null),
    'feedback',  (select count(*) from public.feedback where resolved_at is null)
  ) into v;
  return v;
end $$;

revoke execute on function public.owner_stats(date) from anon, public;
grant execute on function public.owner_stats(date) to authenticated;
