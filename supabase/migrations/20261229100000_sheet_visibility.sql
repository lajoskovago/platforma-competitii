-- Who can open a game's digital scoresheet (follow it live, signatures, PDF):
-- referees and table officials, coaches and club managers of the two teams,
-- competition managers / organiser admins and the platform owner. Nobody else.
-- (Keeping it — writing on it — is unchanged: can_keep_sheet.)
create or replace function public.can_view_sheet(p_sheet_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.can_keep_sheet(p_sheet_id)
      or public.is_admin()
      or public.is_official()
      or exists (
        select 1 from public.scoresheets s join public.games g on g.id = s.game_id
         where s.id = p_sheet_id
           and (g.home_team_id in (select public.my_team_ids()) or g.away_team_id in (select public.my_team_ids())));
$$;
revoke execute on function public.can_view_sheet(uuid) from anon;
