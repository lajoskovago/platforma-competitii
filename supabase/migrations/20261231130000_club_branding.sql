-- Club page design and team logos.
-- * teams.logo_path: a team's own logo (e.g. a club's senior team); without it the team shows the club's logo.
-- * clubs.color_primary / color_accent: the club page's colours (and its installed app's colour).
-- * clubs.page_sections: which sections the club page shows, in this order.

alter table public.teams add column logo_path text;

alter table public.clubs
  add column color_primary text check (color_primary ~ '^#[0-9a-fA-F]{6}$'),
  add column color_accent text check (color_accent ~ '^#[0-9a-fA-F]{6}$'),
  add column page_sections text[] not null default array['news', 'games', 'results', 'gallery']
    check (page_sections <@ array['news', 'games', 'results', 'gallery']::text[]);

-- a team's own logo first, then its club's (same columns as before, so every page keeps working)
create or replace view public.public_teams as
  select tm.id as team_id, tm.name as team_name, cl.id as club_id, cl.name as club_name, cl.city as club_city,
         c.code as category_code, c.name as category_name, c.scope as category_scope, c.sort_order as category_sort,
         coalesce(tm.logo_path, cl.logo_path) as club_logo
    from public.teams tm
    join public.clubs cl on cl.id = tm.club_id
    join public.categories c on c.id = tm.category_id
   where exists (select 1 from public.group_teams gt where gt.team_id = tm.id)
      or exists (select 1 from public.public_stage_group_teams sgt where sgt.team_id = tm.id)
      or exists (select 1 from public.games g
                  where g.competition = any (array['regional', 'national', 'international']::public.game_competition[])
                    and (tm.id = g.home_team_id or tm.id = g.away_team_id));

create or replace view public.public_stage_group_teams as
  select gt.group_id, gt.team_id, gt.seed, t.name as team_name, t.club_id, cl.name as club_name,
         coalesce(t.logo_path, cl.logo_path) as club_logo
    from public.stage_group_teams gt
    join public.public_stage_groups g on g.id = gt.group_id
    join public.teams t on t.id = gt.team_id
    join public.clubs cl on cl.id = t.club_id;

create or replace view public.public_clubs as
  select cl.id, cl.name, cl.city, cl.slug, cl.region, cl.logo_path, cl.cover_path, cl.about, cl.founded,
         cl.website, cl.facebook, cl.instagram, cl.youtube, cl.contact_email, cl.contact_phone,
         cl.recruit_on, cl.recruit_text, cl.recruit_contact, cl.page_updated_at,
         cl.color_primary, cl.color_accent, cl.page_sections
    from public.clubs cl;
