-- =============================================================================
-- FRB licence documents (PDF or image) uploaded by the club, with the season
-- visa's "valid until" date (expired or missing = warning only).
-- Files live in a private bucket; the app serves them after checking access:
--   the club's coaches / managers and admins; the referees and table officials
--   of a game the player is listed for.
-- =============================================================================

alter table public.players
  add column frb_licence_valid_until date,
  add column frb_licence_file text,
  add column frb_licence_uploaded_at timestamptz;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('player-licences', 'player-licences', false, 5242880,
        array['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
-- no storage policies: only the server (service role) reads and writes this bucket

-- Who may open a player's licence document.
create function public.can_view_player_licence(p_player_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.players p where p.id = p_player_id
                  and public.can_manage_club_players(p.club_id))
      or exists (select 1 from public.game_rosters r where r.player_id = p_player_id
                  and public.is_game_official(r.game_id))
      or exists (select 1 from public.sheet_players sp join public.scoresheets s on s.id = sp.sheet_id
                  where sp.player_id = p_player_id and s.game_id is not null
                    and public.is_game_official(s.game_id));
$$;
revoke execute on function public.can_view_player_licence(uuid) from anon, public;
grant execute on function public.can_view_player_licence(uuid) to authenticated;
