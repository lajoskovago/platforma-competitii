-- Club logos, shown on the public site (game cards, standings, team pages). Not on official forms.
-- The file is uploaded by a server action (club managers of that club, or admins) after a permission check;
-- the bucket is public to read, because logos are not personal data and the site shows them to everyone.

alter table public.clubs add column logo_path text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('club-logos', 'club-logos', true, 300000, array['image/webp', 'image/png', 'image/jpeg'])
on conflict (id) do nothing;

-- public teams now also carry their club's logo (column added at the end, so the view can be replaced)
create or replace view public.public_teams as
select tm.id as team_id, tm.name as team_name, cl.id as club_id, cl.name as club_name, cl.city as club_city,
       c.code as category_code, c.name as category_name, c.scope as category_scope, c.sort_order as category_sort,
       cl.logo_path as club_logo
  from public.teams tm
  join public.clubs cl on cl.id = tm.club_id
  join public.categories c on c.id = tm.category_id
 where exists (select 1 from public.group_teams gt where gt.team_id = tm.id)
    or exists (select 1 from public.games g
                where g.competition in ('regional', 'national', 'international') and tm.id in (g.home_team_id, g.away_team_id));
