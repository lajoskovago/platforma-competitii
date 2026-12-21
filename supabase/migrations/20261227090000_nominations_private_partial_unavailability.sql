-- 1. Nominations are for admins and officials only: coaches and club managers no longer see who
--    is nominated, not even for their own games. Officials keep seeing their crew (all statuses)
--    and the accepted nominations of the games they can see.
drop policy if exists "read_visible" on public.game_officials;
create policy "read_visible" on public.game_officials for select to authenticated
  using (
    user_id = auth.uid()
    or public.is_admin()
    or public.can_nominate_region(public.game_region(game_id))
    or public.is_game_official(game_id)  -- security definer: no policy recursion
    or (status = 'accepted' and public.is_official() and public.can_view_game(game_id))
  );

-- 2. Unavailability for part of the day over several days (e.g. Sat–Sun, 10:00–15:00 each day)
alter table public.official_unavailability drop constraint if exists official_unavailability_check1;
comment on column public.official_unavailability.start_time is
  'With end_time: the hours of each day of the period when the official is unavailable (null = from 00:00).';
comment on column public.official_unavailability.end_time is
  'With start_time: the hours of each day of the period when the official is unavailable (null = until 24:00).';
