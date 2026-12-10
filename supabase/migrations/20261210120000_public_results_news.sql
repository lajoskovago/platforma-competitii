-- =============================================================================
-- Public site: results, standings and news.
--   * public_games now also exposes scores, status and team ids (to rank groups)
--   * public_group_teams exposes the seed, public_groups the tournament number
--   * news: written by admins, readable by everyone once published
--   * storage bucket "news" for the news images (public read, admins write)
-- New view columns are appended at the end (create or replace view keeps the old ones).
-- =============================================================================

create or replace view public.public_games as
select g.id,
       g.starts_at,
       g.competition,
       c.code  as category_code,
       c.name  as category_name,
       c.scope as category_scope,
       c.sort_order as category_sort,
       g.label,
       coalesce(h.name, g.home_external, g.home_label) as home_name,
       coalesce(a.name, g.away_external, g.away_label) as away_name,
       h.club_id as home_club_id,
       a.club_id as away_club_id,
       gy.name     as gym_name,
       gy.city     as gym_city,
       gy.address  as gym_address,
       gy.maps_url as gym_maps_url,
       g.group_id,
       gr.name as group_name,
       t.name  as tournament_name,
       (g.status <> 'scheduled') as is_done,
       g.status,
       g.home_score,
       g.away_score,
       g.home_team_id,
       g.away_team_id,
       g.home_label,
       g.away_label,
       t.number as tournament_number
  from public.games g
  join public.categories c on c.id = g.category_id
  left join public.teams h on h.id = g.home_team_id
  left join public.teams a on a.id = g.away_team_id
  left join public.gyms gy on gy.id = g.gym_id
  left join public.groups gr on gr.id = g.group_id
  left join public.tournaments t on t.id = gr.tournament_id
 where g.competition in ('regional', 'national');

create or replace view public.public_groups as
select gr.id as group_id,
       gr.name as group_name,
       gr.region,
       gr.notes,
       gr.sort_order,
       t.name as tournament_name,
       c.code as category_code,
       c.name as category_name,
       c.sort_order as category_sort,
       host.name as host_name,
       hp.start_date,
       hp.end_date,
       gy.name as gym_name,
       gy.city as gym_city,
       gy.address as gym_address,
       gy.maps_url as gym_maps_url,
       t.number as tournament_number
  from public.groups gr
  join public.tournaments t on t.id = gr.tournament_id
  join public.categories c on c.id = t.category_id
  left join public.hosting_proposals hp on hp.id = gr.confirmed_proposal_id
  left join public.teams host on host.id = hp.team_id
  left join public.gyms gy on gy.id = hp.gym_id;

create or replace view public.public_group_teams as
select gt.group_id, tm.id as team_id, tm.name as team_name, cl.id as club_id, cl.name as club_name, cl.city as club_city,
       gt.seed
  from public.group_teams gt
  join public.teams tm on tm.id = gt.team_id
  join public.clubs cl on cl.id = tm.club_id;

-- -----------------------------------------------------------------------------
-- News
-- -----------------------------------------------------------------------------
create table public.news (
  id           uuid primary key default gen_random_uuid(),
  slug         text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title        text not null check (length(trim(title)) > 0),
  summary      text,
  body         text not null default '',
  image_path   text,             -- object path in the "news" storage bucket
  published    boolean not null default true,
  published_at timestamptz not null default now(),
  created_by   uuid references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index on public.news (published_at desc);

alter table public.news enable row level security;

create policy "read_published" on public.news for select to anon, authenticated
  using (published and published_at <= now() or public.is_admin());
create policy "admin_insert" on public.news for insert to authenticated with check (public.is_admin());
create policy "admin_update" on public.news for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "admin_delete" on public.news for delete to authenticated using (public.is_admin());

grant select on public.news to anon;
grant select, insert, update, delete on public.news to authenticated;

-- -----------------------------------------------------------------------------
-- Images of the news: public bucket, only admins upload / replace / delete
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('news', 'news', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- (removing a file needs to read its row as well)
create policy "news_images_admin_select" on storage.objects for select to authenticated
  using (bucket_id = 'news' and public.is_admin());
create policy "news_images_admin_insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'news' and public.is_admin());
create policy "news_images_admin_update" on storage.objects for update to authenticated
  using (bucket_id = 'news' and public.is_admin());
create policy "news_images_admin_delete" on storage.objects for delete to authenticated
  using (bucket_id = 'news' and public.is_admin());
