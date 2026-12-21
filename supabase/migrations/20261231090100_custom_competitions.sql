-- Custom championships, part 1: outside organisers (e.g. the Târgu Mureș amateur league) run their own
-- competitions in FiveCourt, with their own admins and branding.
--
--   organiser (kind 'custom')  -> competitions -> stages (league / groups / knockout) -> stage groups -> teams
--   games of a custom competition: competition = 'custom', stage_group_id set
--
-- An admin of a custom organiser is NOT an admin of SR5/SR6/national: every "any organiser" check
-- (is_admin, nominations, ...) now looks only at region / national organisers.

-- ---------------------------------------------------------------------------- organisers

alter table public.organisers drop constraint organisers_kind_check;
alter table public.organisers add constraint organisers_kind_check check (kind in ('region', 'national', 'custom'));
alter table public.organisers
  add column slug text unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  -- geography of the organiser: which region's officials may work its games
  add column region public.region,
  add column about text check (length(about) <= 2000),
  add column website text check (website ~ '^https://'),
  add column logo_path text,
  add column banner_path text,
  add column accent text check (accent ~ '^#[0-9a-fA-F]{6}$'),
  add column published boolean not null default false,
  add column created_by uuid references public.profiles (id) on delete set null;

-- "any organiser" means a region or the national organiser, never a custom one
create or replace function public.has_organiser_role(p_organiser text, p_roles public.organiser_role[])
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.organiser_roles r join public.organisers o on o.code = r.organiser
                  where r.user_id = auth.uid() and r.role = any (p_roles)
                    and (case when p_organiser is null then o.kind <> 'custom' else r.organiser = p_organiser end));
$$;

/** Owner, or organiser admin / competition manager of this organiser. */
create or replace function public.can_admin_organiser(p_organiser text)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_master_admin()
      or public.has_organiser_role(p_organiser, array['organiser_admin', 'competition_manager']::public.organiser_role[]);
$$;
revoke execute on function public.can_admin_organiser(text) from anon, public;
grant execute on function public.can_admin_organiser(text) to authenticated, service_role;

-- organisers: everybody reads; the owner creates; the organiser's admins edit their own (branding, texts)
-- visitors: regions, national and published outside organisers (an unpublished one stays private)
drop policy "read_public" on public.organisers;
create policy "read_public" on public.organisers for select to anon using (kind <> 'custom' or published);
create policy "owner_insert" on public.organisers for insert to authenticated with check (public.is_master_admin());
create policy "admin_update" on public.organisers for update to authenticated
  using (public.can_admin_organiser(code)) with check (public.can_admin_organiser(code));
create policy "owner_delete" on public.organisers for delete to authenticated using (public.is_master_admin() and kind = 'custom');
-- only the owner changes what kind an organiser is, its code and whether it is listed
create or replace function public.protect_organiser() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_master_admin() and (new.kind is distinct from old.kind or new.code is distinct from old.code
      or new.slug is distinct from old.slug or new.region is distinct from old.region) then
    raise exception 'Doar proprietarul platformei poate schimba aceste date';
  end if;
  return new;
end $$;
create trigger organisers_protect before update on public.organisers for each row execute function public.protect_organiser();

-- ---------------------------------------------------------------------------- categories of custom organisers

alter table public.categories add column organiser text references public.organisers (code) on delete cascade;
alter table public.categories add constraint categories_custom_organiser
  check ((scope = 'custom') = (organiser is not null));

create policy "organiser_insert" on public.categories for insert to authenticated
  with check (scope = 'custom' and public.can_admin_organiser(organiser));
create policy "organiser_update" on public.categories for update to authenticated
  using (scope = 'custom' and public.can_admin_organiser(organiser))
  with check (scope = 'custom' and public.can_admin_organiser(organiser));

-- ---------------------------------------------------------------------------- competitions

create table public.competitions (
  id uuid primary key default gen_random_uuid(),
  organiser text not null references public.organisers (code) on delete cascade,
  category_id uuid not null references public.categories (id) on delete restrict,
  name text not null check (length(name) between 2 and 120),
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  season text not null default '2026-2027',
  about text check (length(about) <= 2000),
  logo_path text,
  banner_path text,
  accent text check (accent ~ '^#[0-9a-fA-F]{6}$'),
  status text not null default 'draft' check (status in ('draft', 'published', 'finished')),
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  unique (organiser, slug)
);
create index on public.competitions (organiser);

-- phases of a competition, in order: a league (everybody plays everybody), groups, or a knockout bracket
create table public.competition_stages (
  id uuid primary key default gen_random_uuid(),
  competition_id uuid not null references public.competitions (id) on delete cascade,
  name text not null check (length(name) between 1 and 80),
  kind text not null check (kind in ('league', 'groups', 'knockout')),
  -- league / groups: how many times each pair meets (1 = once, 2 = home and away)
  legs int not null default 1 check (legs between 1 and 4),
  position int not null default 0,
  created_at timestamptz not null default now()
);
create index on public.competition_stages (competition_id, position);

create table public.stage_groups (
  id uuid primary key default gen_random_uuid(),
  stage_id uuid not null references public.competition_stages (id) on delete cascade,
  name text not null check (length(name) between 1 and 80),
  position int not null default 0
);
create index on public.stage_groups (stage_id, position);

create table public.stage_group_teams (
  group_id uuid not null references public.stage_groups (id) on delete cascade,
  team_id uuid not null references public.teams (id) on delete cascade,
  seed int,
  primary key (group_id, team_id)
);
create index on public.stage_group_teams (team_id);

-- sponsors of an organiser (competition_id null) or of one competition
create table public.sponsors (
  id uuid primary key default gen_random_uuid(),
  organiser text not null references public.organisers (code) on delete cascade,
  competition_id uuid references public.competitions (id) on delete cascade,
  name text not null check (length(name) between 1 and 80),
  logo_path text not null,
  url text check (url ~ '^https://'),
  position int not null default 0
);
create index on public.sponsors (organiser);

/** The organiser a stage group belongs to. */
create or replace function public.stage_group_organiser(p_group uuid)
returns text language sql stable security definer set search_path = '' as $$
  select c.organiser from public.stage_groups g
    join public.competition_stages s on s.id = g.stage_id
    join public.competitions c on c.id = s.competition_id
   where g.id = p_group;
$$;
revoke execute on function public.stage_group_organiser(uuid) from anon, public;
grant execute on function public.stage_group_organiser(uuid) to authenticated, service_role;

alter table public.competitions enable row level security;
alter table public.competition_stages enable row level security;
alter table public.stage_groups enable row level security;
alter table public.stage_group_teams enable row level security;
alter table public.sponsors enable row level security;

-- logged-in users read everything (the public reads published competitions through views below)
create policy "read" on public.competitions for select to authenticated using (true);
create policy "manage" on public.competitions for all to authenticated
  using (public.can_admin_organiser(organiser)) with check (public.can_admin_organiser(organiser));
create policy "read" on public.competition_stages for select to authenticated using (true);
create policy "manage" on public.competition_stages for all to authenticated
  using (exists (select 1 from public.competitions c where c.id = competition_id and public.can_admin_organiser(c.organiser)))
  with check (exists (select 1 from public.competitions c where c.id = competition_id and public.can_admin_organiser(c.organiser)));
create policy "read" on public.stage_groups for select to authenticated using (true);
create policy "manage" on public.stage_groups for all to authenticated
  using (exists (select 1 from public.competition_stages s join public.competitions c on c.id = s.competition_id
                  where s.id = stage_id and public.can_admin_organiser(c.organiser)))
  with check (exists (select 1 from public.competition_stages s join public.competitions c on c.id = s.competition_id
                  where s.id = stage_id and public.can_admin_organiser(c.organiser)));
create policy "read" on public.stage_group_teams for select to authenticated using (true);
create policy "manage" on public.stage_group_teams for all to authenticated
  using (public.can_admin_organiser(public.stage_group_organiser(group_id)))
  with check (public.can_admin_organiser(public.stage_group_organiser(group_id)));
create policy "read" on public.sponsors for select to authenticated using (true);
create policy "manage" on public.sponsors for all to authenticated
  using (public.can_admin_organiser(organiser)) with check (public.can_admin_organiser(organiser));

-- a team in a stage group must play in the competition's category
create or replace function public.check_stage_team() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.stage_groups g join public.competition_stages s on s.id = g.stage_id
                   join public.competitions c on c.id = s.competition_id
                   join public.teams t on t.id = new.team_id and t.category_id = c.category_id
                  where g.id = new.group_id) then
    raise exception 'Echipa nu este înscrisă în categoria competiției';
  end if;
  return new;
end $$;
create trigger stage_group_teams_check before insert or update on public.stage_group_teams
  for each row execute function public.check_stage_team();

-- clubs and teams: a custom organiser's admins add the clubs and teams of their championship
-- (teams only in their own categories; clubs are shared, so they can add but not change other clubs)
create policy "organiser_insert_club" on public.clubs for insert to authenticated
  with check (exists (select 1 from public.organiser_roles r join public.organisers o on o.code = r.organiser
                       where r.user_id = auth.uid() and o.kind = 'custom'
                         and r.role in ('organiser_admin', 'competition_manager')));
create policy "organiser_insert_team" on public.teams for insert to authenticated
  with check (exists (select 1 from public.categories c where c.id = category_id and c.scope = 'custom'
                       and public.can_admin_organiser(c.organiser)));
create policy "organiser_update_team" on public.teams for update to authenticated
  using (exists (select 1 from public.categories c where c.id = category_id and c.scope = 'custom' and public.can_admin_organiser(c.organiser)))
  with check (exists (select 1 from public.categories c where c.id = category_id and c.scope = 'custom' and public.can_admin_organiser(c.organiser)));
create policy "organiser_delete_team" on public.teams for delete to authenticated
  using (exists (select 1 from public.categories c where c.id = category_id and c.scope = 'custom' and public.can_admin_organiser(c.organiser)));

-- ---------------------------------------------------------------------------- games

alter table public.games add column stage_group_id uuid references public.stage_groups (id) on delete cascade;
create index on public.games (stage_group_id);

alter table public.games drop constraint games_competition_shape;
alter table public.games add constraint games_competition_shape check (
  (competition = 'regional' and group_id is not null and stage_group_id is null)
  or (competition in ('national', 'friendly', 'international') and group_id is null and stage_group_id is null
      and category_id is not null and region is not null)
  or (competition = 'custom' and group_id is null and stage_group_id is not null and category_id is not null)
);

create or replace function public.check_game_teams()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.competition = 'regional' then
    select t.category_id into new.category_id
      from public.groups g join public.tournaments t on t.id = g.tournament_id
     where g.id = new.group_id;
    if new.home_team_id is not null and not exists
       (select 1 from public.group_teams where group_id = new.group_id and team_id = new.home_team_id) then
      raise exception 'Echipa gazdă nu face parte din grupă';
    end if;
    if new.away_team_id is not null and not exists
       (select 1 from public.group_teams where group_id = new.group_id and team_id = new.away_team_id) then
      raise exception 'Echipa oaspete nu face parte din grupă';
    end if;
  elsif new.competition = 'custom' then
    -- category and region come from the competition and its organiser
    select c.category_id, coalesce(o.region, new.region) into new.category_id, new.region
      from public.stage_groups g join public.competition_stages s on s.id = g.stage_id
      join public.competitions c on c.id = s.competition_id
      join public.organisers o on o.code = c.organiser
     where g.id = new.stage_group_id;
    if new.home_team_id is not null and not exists
       (select 1 from public.stage_group_teams where group_id = new.stage_group_id and team_id = new.home_team_id) then
      raise exception 'Echipa gazdă nu face parte din această fază';
    end if;
    if new.away_team_id is not null and not exists
       (select 1 from public.stage_group_teams where group_id = new.stage_group_id and team_id = new.away_team_id) then
      raise exception 'Echipa oaspete nu face parte din această fază';
    end if;
    if new.region is null then
      select c.region into new.region from public.teams t join public.clubs c on c.id = t.club_id
       where t.id = coalesce(new.home_team_id, new.away_team_id);
    end if;
  else
    if new.home_team_id is not null and not exists
       (select 1 from public.teams where id = new.home_team_id and category_id = new.category_id) then
      raise exception 'Echipa gazdă nu este înscrisă în această categorie';
    end if;
    if new.away_team_id is not null and not exists
       (select 1 from public.teams where id = new.away_team_id and category_id = new.category_id) then
      raise exception 'Echipa oaspete nu este înscrisă în această categorie';
    end if;
    if new.home_team_id is not null then new.home_external := null; end if;
    if new.away_team_id is not null then new.away_external := null; end if;
    -- region defaults to the region of our club playing the game
    if new.region is null then
      select c.region into new.region from public.teams t join public.clubs c on c.id = t.club_id
       where t.id = coalesce(new.home_team_id, new.away_team_id);
    end if;
  end if;
  return new;
end $$;

-- custom games: handled by their own policies below, not by the region rules
create or replace function public.can_manage_game_row(p_competition public.game_competition, p_group_id uuid, p_region public.region, p_home uuid, p_away uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select case
    when p_competition = 'regional' then public.can_manage_group_games(p_group_id)
    when p_competition = 'custom' then false
    else public.can_admin_region(p_region)
      or p_home in (select public.my_team_ids())
      or p_away in (select public.my_team_ids())
  end;
$$;

create policy "custom_read" on public.games for select to authenticated using (competition = 'custom');
create policy "custom_insert" on public.games for insert to authenticated
  with check (competition = 'custom' and public.can_admin_organiser(public.stage_group_organiser(stage_group_id)));
create policy "custom_update" on public.games for update to authenticated
  using (competition = 'custom' and public.can_admin_organiser(public.stage_group_organiser(stage_group_id)))
  with check (competition = 'custom' and public.can_admin_organiser(public.stage_group_organiser(stage_group_id)));
create policy "custom_delete" on public.games for delete to authenticated
  using (competition = 'custom' and public.can_admin_organiser(public.stage_group_organiser(stage_group_id)));

-- ---------------------------------------------------------------------------- public (logged-out) views

create view public.public_organisers as
select o.code, o.slug, o.name, o.about, o.website, o.logo_path, o.banner_path, o.accent
  from public.organisers o
 where o.kind = 'custom' and o.published and o.slug is not null;

create view public.public_competitions as
select c.id, c.organiser, o.slug as organiser_slug, o.name as organiser_name, c.slug, c.name, c.season, c.about,
       coalesce(c.logo_path, o.logo_path) as logo_path, coalesce(c.banner_path, o.banner_path) as banner_path,
       coalesce(c.accent, o.accent) as accent, c.status, c.sort_order, c.category_id, cat.name as category_name
  from public.competitions c
  join public.organisers o on o.code = c.organiser
  join public.categories cat on cat.id = c.category_id
 where o.published and o.slug is not null and c.status in ('published', 'finished');

create view public.public_stages as
select s.id, s.competition_id, s.name, s.kind, s.legs, s.position
  from public.competition_stages s
 where s.competition_id in (select id from public.public_competitions);

create view public.public_stage_groups as
select g.id, g.stage_id, g.name, g.position, s.competition_id
  from public.stage_groups g join public.public_stages s on s.id = g.stage_id;

create view public.public_stage_group_teams as
select gt.group_id, gt.team_id, gt.seed, t.name as team_name, t.club_id, cl.name as club_name, cl.logo_path as club_logo
  from public.stage_group_teams gt
  join public.public_stage_groups g on g.id = gt.group_id
  join public.teams t on t.id = gt.team_id
  join public.clubs cl on cl.id = t.club_id;

create view public.public_sponsors as
select s.id, s.organiser, s.competition_id, s.name, s.logo_path, s.url, s.position
  from public.sponsors s join public.organisers o on o.code = s.organiser
 where o.published and o.kind = 'custom';

-- public games and teams now include the games of published custom competitions
create or replace view public.public_games as
 SELECT g.id, g.starts_at, g.competition, c.code AS category_code, c.name AS category_name, c.scope AS category_scope,
    c.sort_order AS category_sort, g.label,
    COALESCE(h.name, g.home_external, g.home_label) AS home_name,
    COALESCE(a.name, g.away_external, g.away_label) AS away_name,
    h.club_id AS home_club_id, a.club_id AS away_club_id,
    gy.name AS gym_name, gy.city AS gym_city, gy.address AS gym_address, gy.maps_url AS gym_maps_url,
    g.group_id, COALESCE(gr.name, sg.name) AS group_name, t.name AS tournament_name,
    (g.status <> 'scheduled'::game_status) AS is_done, g.status, g.home_score, g.away_score,
    g.home_team_id, g.away_team_id, g.home_label, g.away_label, t.number AS tournament_number, g.stream_url,
    g.stage_group_id, st.competition_id, pc.name AS competition_name, pc.organiser_slug, pc.slug AS competition_slug
   FROM games g
     JOIN categories c ON c.id = g.category_id
     LEFT JOIN teams h ON h.id = g.home_team_id
     LEFT JOIN teams a ON a.id = g.away_team_id
     LEFT JOIN gyms gy ON gy.id = g.gym_id
     LEFT JOIN groups gr ON gr.id = g.group_id
     LEFT JOIN tournaments t ON t.id = gr.tournament_id
     LEFT JOIN stage_groups sg ON sg.id = g.stage_group_id
     LEFT JOIN competition_stages st ON st.id = sg.stage_id
     LEFT JOIN public_competitions pc ON pc.id = st.competition_id
  WHERE g.competition = ANY (ARRAY['regional'::game_competition, 'national'::game_competition, 'international'::game_competition])
     OR (g.competition = 'custom'::game_competition AND pc.id IS NOT NULL);

create or replace view public.public_teams as
select tm.id as team_id, tm.name as team_name, cl.id as club_id, cl.name as club_name, cl.city as club_city,
       c.code as category_code, c.name as category_name, c.scope as category_scope, c.sort_order as category_sort,
       cl.logo_path as club_logo
  from public.teams tm
  join public.clubs cl on cl.id = tm.club_id
  join public.categories c on c.id = tm.category_id
 where exists (select 1 from public.group_teams gt where gt.team_id = tm.id)
    or exists (select 1 from public.public_stage_group_teams sgt where sgt.team_id = tm.id)
    or exists (select 1 from public.games g
                where g.competition in ('regional', 'national', 'international') and tm.id in (g.home_team_id, g.away_team_id));

grant select on public.public_organisers, public.public_competitions, public.public_stages, public.public_stage_groups,
  public.public_stage_group_teams, public.public_sponsors to anon, authenticated;

-- logos, banners and sponsor logos: public to read, uploaded by the server after a permission check
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('brand-assets', 'brand-assets', true, 800000, array['image/webp', 'image/png', 'image/jpeg'])
on conflict (id) do nothing;
