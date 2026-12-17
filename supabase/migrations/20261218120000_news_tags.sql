-- News: free tags, the organiser it belongs to, and links to championships (categories)
-- and teams. Linked news show on those public pages; followers of a linked team get a
-- push notification once, when the article is published (notified_at).

alter table public.news
  add column organiser text references public.organisers (code) on delete set null,
  add column tags text[] not null default '{}',
  add column category_ids uuid[] not null default '{}',
  add column team_ids uuid[] not null default '{}',
  add column notified_at timestamptz;

alter table public.news add constraint news_tags_limit check (cardinality(tags) <= 10);

create index news_tags on public.news using gin (tags);
create index news_category_ids on public.news using gin (category_ids);
create index news_team_ids on public.news using gin (team_ids);

-- Tags already used on published news, most used first (suggestions in the editor and
-- chips on the public news page).
create or replace function public.news_tag_counts()
returns table (tag text, n bigint) language sql stable security definer set search_path = '' as $$
  select t, count(*) from public.news, unnest(tags) t
   where published and published_at <= now()
   group by t order by count(*) desc, t;
$$;
grant execute on function public.news_tag_counts() to anon, authenticated;

-- Visitors read the organisers (news filter) and the championships (links under articles).
create policy "read_public" on public.organisers for select to anon using (true);

create view public.public_categories as
select c.id as category_id, c.code as category_code, c.name as category_name, c.scope as category_scope, c.sort_order as category_sort
  from public.categories c;
grant select on public.public_categories to anon, authenticated;
