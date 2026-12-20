-- Games waiting for "the winner / loser of another game" in a group.
-- Until now only "Câștigătoare SF1" / "Învinsă SF2" were understood. Organisers also write
-- "Câștigătoare - meci 1", "Invinsa jocul 2", "Castigatoarea semifinalei 1", ... so the
-- placeholder text is now parsed loosely:
--   * winner words: câștig…, învingăt… ; loser words: învins…, pierzăt…, perdant…
--   * which game: SF1 / SF2 / semifinala 1|2  ->  the group's semifinal (as before)
--                 meci N / meciul N / jocul N / joc N / M N  ->  game N of the group:
--                 the game labelled "N" / "Meci N" if there is one, else the N-th game by start time
-- Rules kept from before: a placeholder whose text was cleared (team chosen by hand) is never
-- touched; a waiting game that already has a result is never changed; a corrected or removed
-- result updates the waiting games again.

-- 'W:SF1', 'L:G2', ... or null when the text is not a placeholder
create or replace function public.placeholder_ref(p_label text)
returns text language plpgsql immutable set search_path = '' as $$
declare
  s    text;
  k    text;
  m    text[];
begin
  if p_label is null then return null; end if;
  s := lower(translate(p_label, 'ĂÂÎȘŞȚŢăâîșşțţ', 'AAISSTTaaisstt'));
  s := btrim(regexp_replace(s, '[^a-z0-9]+', ' ', 'g'));
  if s ~ '^(castig|invingat|winner)' then k := 'W';
  elsif s ~ '^(invins|pierzat|perdant|loser)' then k := 'L';
  else return null;
  end if;
  m := regexp_match(s, '\y(?:sf|semifinal[a-z]*)\s*([12])\y');
  if m is not null then return k || ':SF' || m[1]; end if;
  m := regexp_match(s, '\y(?:meciul|meci|jocul|joc|game|m)\s*([0-9]{1,2})\y');
  if m is not null then return k || ':G' || m[1]; end if;
  return null;
end $$;

-- the game of a group a placeholder points to
create or replace function public.placeholder_source(p_group uuid, p_ref text)
returns uuid language plpgsql stable security definer set search_path = '' as $$
declare
  v_what text := split_part(p_ref, ':', 2);
  v_n    int;
  v_id   uuid;
begin
  if p_group is null or v_what = '' then return null; end if;
  if v_what like 'SF%' then
    select id into v_id from public.games
     where group_id = p_group and public.semifinal_of(id) = v_what limit 1;
    return v_id;
  end if;
  v_n := substr(v_what, 2)::int;
  select id into v_id from public.games
   where group_id = p_group
     and btrim(regexp_replace(lower(translate(coalesce(label, ''), 'ĂÂÎȘŞȚŢăâîșşțţ', 'AAISSTTaaisstt')),
                              '[^a-z0-9]+', ' ', 'g')) ~ ('^((meciul|meci|jocul|joc) )?' || v_n || '$')
   order by starts_at, id limit 1;
  if v_id is null then
    select id into v_id from public.games where group_id = p_group
     order by starts_at, id offset v_n - 1 limit 1;
  end if;
  return v_id;
end $$;

-- the team a placeholder stands for right now (null while the source game has no result)
create or replace function public.placeholder_team(p_group uuid, p_label text)
returns uuid language plpgsql stable security definer set search_path = '' as $$
declare
  v_ref  text := public.placeholder_ref(p_label);
  v_src  uuid;
  g      record;
  v_win  uuid;
  v_lose uuid;
begin
  if v_ref is null then return null; end if;
  v_src := public.placeholder_source(p_group, v_ref);
  if v_src is null then return null; end if;
  select status, home_score, away_score, home_team_id, away_team_id into g from public.games where id = v_src;
  if g.status = 'played' and g.home_score is not null and g.away_score is not null and g.home_score <> g.away_score then
    if g.home_score > g.away_score then v_win := g.home_team_id; v_lose := g.away_team_id;
    else v_win := g.away_team_id; v_lose := g.home_team_id; end if;
  elsif g.status = 'forfeit_home' then v_win := g.away_team_id; v_lose := g.home_team_id;
  elsif g.status = 'forfeit_away' then v_win := g.home_team_id; v_lose := g.away_team_id;
  end if;
  return case left(v_ref, 1) when 'W' then v_win else v_lose end;
end $$;

-- semifinals without a name: groups "waiting on semifinals" are now recognised with any wording
create or replace function public.semifinal_of(p_game_id uuid)
returns text language plpgsql stable security definer set search_path = '' as $$
declare
  v_group uuid;
  v_label text;
  v_rank  int;
begin
  select group_id, label into v_group, v_label from public.games where id = p_game_id;
  if v_group is null then return null; end if;
  if v_label ~* '^semifinala\s*1(\D|$)' then return 'SF1'; end if;
  if v_label ~* '^semifinala\s*2(\D|$)' then return 'SF2'; end if;

  if not exists (select 1 from public.games where group_id = v_group
                  and (public.placeholder_ref(home_label) like '_:SF_' or public.placeholder_ref(away_label) like '_:SF_')) then
    return null;
  end if;
  if exists (select 1 from public.games where group_id = v_group and label ~* '^semifinala\s*[12](\D|$)') then
    return null;
  end if;

  select n into v_rank from (
    select id, row_number() over (order by starts_at, id) as n
      from public.games
     where group_id = v_group
       and home_team_id is not null and away_team_id is not null
       and home_label is null and away_label is null
  ) x where x.id = p_game_id;
  return case v_rank when 1 then 'SF1' when 2 then 'SF2' end;
end $$;

-- after a result (or any change that can move one): refresh the waiting games of the group
create or replace function public.advance_semifinal()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.group_id is null then return new; end if;
  update public.games g
     set home_team_id = x.h, away_team_id = x.a
    from (select w.id,
                 case when public.placeholder_ref(w.home_label) is null then w.home_team_id
                      else public.placeholder_team(w.group_id, w.home_label) end as h,
                 case when public.placeholder_ref(w.away_label) is null then w.away_team_id
                      else public.placeholder_team(w.group_id, w.away_label) end as a
            from public.games w
           where w.group_id = new.group_id
             and w.id <> new.id
             and w.status = 'scheduled'
             and (public.placeholder_ref(w.home_label) is not null or public.placeholder_ref(w.away_label) is not null)) x
   where g.id = x.id
     and (g.home_team_id is distinct from x.h or g.away_team_id is distinct from x.a)
     -- never the same team on both sides (e.g. games being renamed one at a time): wait
     and (x.h is null or x.a is null or x.h <> x.a);
  return new;
end $$;

drop trigger if exists games_advance_semifinal on public.games;
create trigger games_advance_semifinal
  after insert or update of status, home_score, away_score, home_team_id, away_team_id, label, starts_at on public.games
  for each row execute function public.advance_semifinal();

-- a placeholder typed (or corrected) after the game it points to was played: fill it at once
create or replace function public.fill_placeholders()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.group_id is null or new.status <> 'scheduled' then return new; end if;
  if public.placeholder_ref(new.home_label) is not null then
    new.home_team_id := public.placeholder_team(new.group_id, new.home_label);
  end if;
  if public.placeholder_ref(new.away_label) is not null then
    new.away_team_id := public.placeholder_team(new.group_id, new.away_label);
  end if;
  if new.home_team_id = new.away_team_id then
    raise exception 'Ambele echipe ar fi aceeași echipă: verificați textul „câștigătoare / învinsă …”';
  end if;
  return new;
end $$;

drop trigger if exists games_before_placeholders on public.games;
create trigger games_before_placeholders
  before insert or update of home_label, away_label on public.games
  for each row execute function public.fill_placeholders();

-- waiting games with any wording, whose source game is already played
update public.games set home_label = home_label
 where status = 'scheduled'
   and (public.placeholder_ref(home_label) is not null or public.placeholder_ref(away_label) is not null);
