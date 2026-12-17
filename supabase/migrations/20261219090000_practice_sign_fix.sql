-- Practice sheets after the end: 'v_all || ''doctor''' read 'doctor' as an array literal and failed,
-- so nobody (officials, doctor) could sign an ended practice sheet. Same function, with array_append.

create or replace function public.sheet_sign_roles(p_sheet_id uuid)
returns text[] language plpgsql stable security definer set search_path = '' as $$
declare
  v_sheet public.scoresheets%rowtype;
  v_game  public.games%rowtype;
  v_roles text[] := '{}';
  v_all   text[] := array['scorer', 'assistant_scorer', 'timekeeper', 'shot_clock', 'referee_1', 'referee_2', 'referee_3'];
  v_keep  boolean;
begin
  select * into v_sheet from public.scoresheets where id = p_sheet_id;
  if not found or auth.uid() is null then return v_roles; end if;
  v_keep := public.can_keep_sheet(p_sheet_id);

  if v_sheet.is_practice then
    if not v_keep then return v_roles; end if;
    if v_sheet.status = 'live' then return array['coach_home', 'coach_away', 'doctor']; end if;
    return array_append(v_all, 'doctor');
  end if;

  select * into v_game from public.games where id = v_sheet.game_id;
  if v_sheet.status = 'live' then
    -- coaches: their own team; the keeper's phone: both teams
    if v_keep or v_game.home_team_id in (select public.my_team_ids()) then v_roles := array_append(v_roles, 'coach_home'); end if;
    if v_keep or v_game.away_team_id in (select public.my_team_ids()) then v_roles := array_append(v_roles, 'coach_away'); end if;
  elsif public.game_without_nominations(v_sheet.game_id) then
    if v_keep then v_roles := v_all; end if;
  else
    -- nominated positions: one's own, or all of them on the keeper's phone
    select coalesce(array_agg(distinct o.position::text), '{}') into v_roles
      from public.game_officials o
     where o.game_id = v_sheet.game_id and o.status <> 'rejected'
       and o.position::text = any (v_all)
       and (o.user_id = auth.uid() or v_keep);
  end if;
  -- the doctor signs on the keeper's phone, any time
  if v_keep then v_roles := array_append(v_roles, 'doctor'); end if;
  return v_roles;
end $$;
