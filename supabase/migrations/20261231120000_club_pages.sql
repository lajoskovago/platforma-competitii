-- Club pages: a public mini-site per club (/cluburi/<slug>) with posts, photo albums, sponsors,
-- an "about" box and recruitment info. Fans can follow a whole club.
-- All writes go through server actions (service key) after permission checks; the tables only
-- need public read access.

-- ---------------------------------------------------------------- club page details
alter table public.clubs
  add column slug text,
  add column cover_path text,
  add column about text check (length(about) <= 3000),
  add column founded int check (founded between 1850 and 2100),
  add column website text check (length(website) <= 300),
  add column facebook text check (length(facebook) <= 300),
  add column instagram text check (length(instagram) <= 300),
  add column youtube text check (length(youtube) <= 300),
  add column contact_email text check (length(contact_email) <= 200),
  add column contact_phone text check (length(contact_phone) <= 40),
  add column recruit_on boolean not null default false,
  add column recruit_text text check (length(recruit_text) <= 2000),
  add column recruit_contact text check (length(recruit_contact) <= 300),
  add column page_updated_at timestamptz;

/** "A.C.S. Baschet Star Oradea" → "acs-baschet-star-oradea" */
create or replace function public.club_slug_base(p text)
returns text language sql immutable set search_path = '' as $$
  select coalesce(nullif(trim(both '-' from regexp_replace(
    lower(translate(coalesce(p, ''), 'ăâîșşțţĂÂÎȘŞȚŢáéíóöőúüűÁÉÍÓÖŐÚÜŰ', 'aaissttAAISSTTaeiooouuuAEIOOOUUU')),
    '[^a-z0-9]+', '-', 'g')), ''), 'club');
$$;

/** A slug not used by any other club: the base, or base-2, base-3… */
create or replace function public.unique_club_slug(p_name text, p_id uuid)
returns text language plpgsql stable set search_path = '' as $$
declare
  v_base text := left(public.club_slug_base(p_name), 60);
  v_slug text := v_base;
  n int := 1;
begin
  while exists (select 1 from public.clubs c where c.slug = v_slug and c.id <> p_id) loop
    n := n + 1;
    v_slug := v_base || '-' || n;
  end loop;
  return v_slug;
end;
$$;

create or replace function public.clubs_set_slug()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.slug is null or new.slug = '' then
    new.slug := public.unique_club_slug(new.name, new.id);
  end if;
  return new;
end;
$$;

-- existing clubs, oldest first, so the oldest club keeps the plain name
do $$
declare r record;
begin
  for r in select id, name from public.clubs order by created_at, id loop
    update public.clubs set slug = public.unique_club_slug(r.name, r.id) where id = r.id;
  end loop;
end $$;

create trigger clubs_set_slug before insert on public.clubs
  for each row execute function public.clubs_set_slug();

-- '' = "make one from the name" (the trigger fills it in)
alter table public.clubs alter column slug set not null;
alter table public.clubs alter column slug set default '';
alter table public.clubs add constraint clubs_slug_key unique (slug);
alter table public.clubs add constraint clubs_slug_format check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$');

-- ---------------------------------------------------------------- posts
create table public.club_posts (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs (id) on delete cascade,
  team_id uuid references public.teams (id) on delete set null,
  title text not null check (length(title) between 3 and 140),
  body text not null default '' check (length(body) <= 8000),
  image_path text,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  hidden_at timestamptz,
  hidden_by uuid references public.profiles (id) on delete set null,
  hidden_reason text check (length(hidden_reason) <= 300),
  notified_at timestamptz,
  report_count int not null default 0
);
create index on public.club_posts (club_id, created_at desc);
create index on public.club_posts (team_id) where team_id is not null;

create table public.club_post_reports (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.club_posts (id) on delete cascade,
  reason text not null check (length(reason) between 3 and 1000),
  ip_hash text,
  user_id uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index on public.club_post_reports (post_id);
create index on public.club_post_reports (ip_hash, created_at);

-- ---------------------------------------------------------------- photo albums
create table public.club_albums (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs (id) on delete cascade,
  title text not null check (length(title) between 2 and 120),
  taken_on date,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index on public.club_albums (club_id, created_at desc);

create table public.club_photos (
  id uuid primary key default gen_random_uuid(),
  album_id uuid not null references public.club_albums (id) on delete cascade,
  club_id uuid not null references public.clubs (id) on delete cascade,
  path text not null,
  caption text check (length(caption) <= 200),
  width int,
  height int,
  created_at timestamptz not null default now()
);
create index on public.club_photos (album_id, created_at);
create index on public.club_photos (club_id);

-- ---------------------------------------------------------------- sponsors
create table public.club_sponsors (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs (id) on delete cascade,
  name text not null check (length(name) between 1 and 120),
  logo_path text,
  url text check (length(url) <= 300),
  position int not null default 0
);
create index on public.club_sponsors (club_id, position);

-- ---------------------------------------------------------------- read access
alter table public.club_posts enable row level security;
alter table public.club_post_reports enable row level security;
alter table public.club_albums enable row level security;
alter table public.club_photos enable row level security;
alter table public.club_sponsors enable row level security;

create policy "read_visible" on public.club_posts for select to anon, authenticated using (hidden_at is null);
create policy "read_all" on public.club_albums for select to anon, authenticated using (true);
create policy "read_all" on public.club_photos for select to anon, authenticated using (true);
create policy "read_all" on public.club_sponsors for select to anon, authenticated using (true);
-- reports: no policy = only the server reads them

revoke insert, update, delete on public.club_posts, public.club_post_reports, public.club_albums,
  public.club_photos, public.club_sponsors from anon, authenticated;
revoke all on public.club_post_reports from anon, authenticated;

-- the public part of a club (clubs itself is readable only when logged in);
-- the first three columns stay as before (home page count, program filter)
create or replace view public.public_clubs as
  select cl.id, cl.name, cl.city, cl.slug, cl.region, cl.logo_path, cl.cover_path, cl.about, cl.founded,
         cl.website, cl.facebook, cl.instagram, cl.youtube, cl.contact_email, cl.contact_phone,
         cl.recruit_on, cl.recruit_text, cl.recruit_contact, cl.page_updated_at
    from public.clubs cl;
grant select on public.public_clubs to anon, authenticated;

-- ---------------------------------------------------------------- following a club
alter table public.team_follows add column club_ids uuid[] not null default '{}';
create index on public.team_follows using gin (club_ids);

-- ---------------------------------------------------------------- pictures
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('club-media', 'club-media', true, 800000, array['image/webp', 'image/png', 'image/jpeg'])
on conflict (id) do nothing;
