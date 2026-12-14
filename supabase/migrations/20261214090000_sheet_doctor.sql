-- Doctor of the game: the stamp (photographed from paper, background removed on the phone) and the
-- doctor's signature, drawn on the phone of whoever keeps the sheet. Printed top right on the PDF.
-- Corrections to lists or score do not remove them.

alter table public.sheet_signatures drop constraint sheet_signatures_role_check;
alter table public.sheet_signatures add constraint sheet_signatures_role_check check (role in (
  'coach_home', 'coach_away',
  'scorer', 'assistant_scorer', 'timekeeper', 'shot_clock',
  'referee_1', 'referee_2', 'referee_3',
  'doctor'));

alter table public.scoresheets
  add column doctor_name  text check (doctor_name is null or length(doctor_name) <= 80),
  add column doctor_stamp text check (doctor_stamp is null
                                      or (doctor_stamp like 'data:image/png;base64,%' and length(doctor_stamp) < 400000));

create or replace function public.drop_official_signatures(p_sheet_id uuid)
returns void language sql security definer set search_path = '' as $$
  delete from public.sheet_signatures
   where sheet_id = p_sheet_id and role not in ('coach_home', 'coach_away', 'doctor');
$$;
revoke execute on function public.drop_official_signatures(uuid) from anon, public, authenticated;

create function public.set_sheet_doctor(p_sheet_id uuid, p_name text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.can_keep_sheet(p_sheet_id) then raise exception 'Nu puteți modifica această foaie de joc'; end if;
  update public.scoresheets set doctor_name = nullif(trim(coalesce(p_name, '')), '') where id = p_sheet_id;
end $$;
revoke execute on function public.set_sheet_doctor(uuid, text) from anon, public;
grant execute on function public.set_sheet_doctor(uuid, text) to authenticated;

-- p_stamp null removes the stamp
create function public.set_sheet_doctor_stamp(p_sheet_id uuid, p_stamp text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.can_keep_sheet(p_sheet_id) then raise exception 'Nu puteți modifica această foaie de joc'; end if;
  update public.scoresheets set doctor_stamp = p_stamp where id = p_sheet_id;
end $$;
revoke execute on function public.set_sheet_doctor_stamp(uuid, text) from anon, public;
grant execute on function public.set_sheet_doctor_stamp(uuid, text) to authenticated;

-- the doctor's line: on the phone of whoever keeps the sheet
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
    return v_all || 'doctor';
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

create or replace function public.sign_sheet(p_sheet_id uuid, p_role text, p_image text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_sheet public.scoresheets%rowtype;
  v_name  text;
begin
  if not (p_role = any (public.sheet_sign_roles(p_sheet_id))) then
    raise exception 'Nu puteți semna acum în această calitate';
  end if;
  select * into v_sheet from public.scoresheets where id = p_sheet_id;
  -- the person of the line
  if p_role = 'doctor' then v_name := coalesce(nullif(trim(v_sheet.doctor_name), ''), 'Medic');
  elsif p_role = 'coach_home' then v_name := nullif(trim(v_sheet.home_coach), '');
  elsif p_role = 'coach_away' then v_name := nullif(trim(v_sheet.away_coach), '');
  elsif public.sheet_typed_officials(p_sheet_id) then v_name := nullif(trim(v_sheet.official_names ->> p_role), '');
  elsif v_sheet.game_id is not null then
    select nullif(trim(p.full_name), '') into v_name
      from public.game_officials o join public.profiles p on p.id = o.user_id
     where o.game_id = v_sheet.game_id and o.position::text = p_role and o.status <> 'rejected'
     limit 1;
  end if;
  if v_name is null then
    select nullif(trim(full_name), '') into v_name from public.profiles where id = auth.uid();
  end if;
  insert into public.sheet_signatures (sheet_id, role, user_id, name, image)
  values (p_sheet_id, p_role, auth.uid(), coalesce(v_name, 'Fără nume'), p_image)
  on conflict (sheet_id, role) do update
    set user_id = excluded.user_id, name = excluded.name, image = excluded.image, signed_at = now();
end $$;
