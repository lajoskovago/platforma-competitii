-- Nominations follow the nominations roles only (competition managers need their own role),
-- split by kind: referees / table officials, the latter optionally limited to a city.
-- News: owner, organiser admins, competition managers and the new news editors.

create or replace function public.city_key(p text)
returns text language sql immutable set search_path = '' as $$
  select nullif(regexp_replace(translate(lower(btrim(coalesce(p, ''))), 'ăâîșşțţ', 'aaiisstt'), '[-\s]+', ' ', 'g'), '');
$$;

-- Owner, organiser admin of the region, or a nominations role there (null region: anywhere).
create or replace function public.can_nominate_region(p_region public.region)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_master_admin()
      or public.has_organiser_role(p_region::text,
           array['organiser_admin', 'nominations_referees', 'nominations_table']::public.organiser_role[]);
$$;

create or replace function public.can_nominate_any()
returns boolean language sql stable security definer set search_path = '' as $$
  select public.can_nominate_region(null);
$$;

-- May the current user nominate someone for this position of this game?
create or replace function public.can_nominate_position(p_game_id uuid, p_position public.official_position)
returns boolean language sql stable security definer set search_path = '' as $$
  with g as (
    select coalesce(public.game_officials_region(ga.id), public.game_region(ga.id))::text as region, gy.city
      from public.games ga left join public.gyms gy on gy.id = ga.gym_id
     where ga.id = p_game_id
  )
  select public.is_master_admin()
      or exists (
        select 1 from g join public.organiser_roles r on r.user_id = auth.uid()
         where (g.region is null or r.organiser = g.region)
           and (r.role = 'organiser_admin'
                or (r.role = 'nominations_referees' and p_position in ('referee_1', 'referee_2', 'referee_3'))
                or (r.role = 'nominations_table' and p_position not in ('referee_1', 'referee_2', 'referee_3')
                    and (r.city is null or public.city_key(r.city) = public.city_key(g.city)))));
$$;
revoke execute on function public.can_nominate_position(uuid, public.official_position) from anon;

drop policy if exists "nominator_insert" on public.game_officials;
drop policy if exists "nominator_update" on public.game_officials;
drop policy if exists "nominator_delete" on public.game_officials;
create policy "nominator_insert" on public.game_officials for insert to authenticated
  with check (public.can_nominate_position(game_id, position));
create policy "nominator_update" on public.game_officials for update to authenticated
  using (public.can_nominate_position(game_id, position)) with check (public.can_nominate_position(game_id, position));
create policy "nominator_delete" on public.game_officials for delete to authenticated
  using (public.can_nominate_position(game_id, position));

-- ---------------------------------------------------------------------------
-- News

create or replace function public.can_edit_news()
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_master_admin()
      or public.has_organiser_role(null,
           array['organiser_admin', 'competition_manager', 'news_editor']::public.organiser_role[]);
$$;
-- executable by visitors too: the public news policy calls it

drop policy if exists "read_published" on public.news;
drop policy if exists "admin_insert" on public.news;
drop policy if exists "admin_update" on public.news;
drop policy if exists "admin_delete" on public.news;
create policy "read_published" on public.news for select
  using ((published and published_at <= now()) or public.can_edit_news());
create policy "admin_insert" on public.news for insert to authenticated with check (public.can_edit_news());
create policy "admin_update" on public.news for update to authenticated
  using (public.can_edit_news()) with check (public.can_edit_news());
create policy "admin_delete" on public.news for delete to authenticated using (public.can_edit_news());

drop policy if exists "news_images_admin_insert" on storage.objects;
drop policy if exists "news_images_admin_update" on storage.objects;
drop policy if exists "news_images_admin_delete" on storage.objects;
drop policy if exists "news_images_admin_select" on storage.objects;
create policy "news_images_admin_insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'news' and public.can_edit_news());
create policy "news_images_admin_update" on storage.objects for update to authenticated
  using (bucket_id = 'news' and public.can_edit_news());
create policy "news_images_admin_delete" on storage.objects for delete to authenticated
  using (bucket_id = 'news' and public.can_edit_news());
create policy "news_images_admin_select" on storage.objects for select to authenticated
  using (bucket_id = 'news' and public.can_edit_news());

-- ---------------------------------------------------------------------------
-- Games outside regional groups (national, international, friendly): visible to the
-- region's managers and nominators by role (not only by the region on their profile)

create or replace function public.can_view_game_row(
  p_competition public.game_competition, p_group_id uuid, p_region public.region, p_home uuid, p_away uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select case
    when p_competition = 'regional' then public.can_view_group(p_group_id)
    else public.is_master_admin()
      or (p_region is not null and (public.can_admin_region(p_region) or public.can_nominate_region(p_region)))
      or ((public.is_admin() or public.is_official()) and public.my_region() = p_region)
      or p_home in (select public.my_team_ids())
      or p_away in (select public.my_team_ids())
  end;
$$;
