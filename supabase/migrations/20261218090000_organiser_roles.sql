-- FiveCourt permission model, part 1: organisers and organiser roles.
--
--   platform owner (profiles.role = 'master_admin')          everything
--   organiser_admin       (per organiser)                    runs the organiser, grants the roles below in it
--   competition_manager   (per organiser)                    competitions, groups, games, results, news, nominations
--   nominations_referees  (per organiser)                    nominates referees
--   nominations_table     (per organiser, optional city)     nominates table officials
--
-- The central checks (is_admin, can_admin_region, can_nominate_region, can_nominate_any)
-- keep their signatures and are rebuilt on these roles, so every existing policy follows.
-- The old 'regional_admin' role and profiles.can_nominate are migrated and no longer used.

create table public.organisers (
  code text primary key,
  name text not null,
  kind text not null check (kind in ('region', 'national')),
  created_at timestamptz not null default now()
);
insert into public.organisers (code, name, kind) values
  ('SR5', 'Regiunea 5', 'region'),
  ('SR6', 'Regiunea 6', 'region'),
  ('NAT', 'Național', 'national');

alter table public.organisers enable row level security;
create policy "read" on public.organisers for select to authenticated using (true);

create type public.organiser_role as enum
  ('organiser_admin', 'competition_manager', 'nominations_referees', 'nominations_table');

create table public.organiser_roles (
  id uuid primary key default gen_random_uuid(),
  organiser text not null references public.organisers (code) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.organiser_role not null,
  -- only for nominations_table: limit to games in this city (null = whole organiser)
  city text check (city is null or role = 'nominations_table'),
  granted_by uuid references public.profiles (id) on delete set null,
  granted_at timestamptz not null default now(),
  unique (organiser, user_id, role)
);
create index organiser_roles_user on public.organiser_roles (user_id);

-- Log of every role change (who, to whom, what). Kept when the people are deleted.
create table public.role_changes (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor_id uuid references public.profiles (id) on delete set null,
  actor_name text,
  target_id uuid references public.profiles (id) on delete set null,
  target_name text,
  organiser text,
  role text not null,
  action text not null check (action in ('grant', 'revoke', 'migrate')),
  city text
);
create index role_changes_at on public.role_changes (at desc);

-- ---------------------------------------------------------------------------
-- Checks

create or replace function public.has_organiser_role(p_organiser text, p_roles public.organiser_role[])
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.organiser_roles r
                  where r.user_id = auth.uid() and r.role = any (p_roles)
                    and (p_organiser is null or r.organiser = p_organiser));
$$;

-- Organiser admin of this organiser (or the owner). Grants roles inside it.
create or replace function public.can_manage_organiser(p_organiser text)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_master_admin()
      or public.has_organiser_role(p_organiser, array['organiser_admin']::public.organiser_role[]);
$$;

-- Owner, or organiser admin / competition manager anywhere (was: master or regional admin).
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_master_admin()
      or public.has_organiser_role(null, array['organiser_admin', 'competition_manager']::public.organiser_role[]);
$$;

-- Null region = mixed group: any regional organiser's admin / competition manager.
create or replace function public.can_admin_region(p_region public.region)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_master_admin()
      or public.has_organiser_role(p_region::text, array['organiser_admin', 'competition_manager']::public.organiser_role[]);
$$;

create or replace function public.can_nominate_region(p_region public.region)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.can_admin_region(p_region)
      or public.has_organiser_role(p_region::text, array['nominations_referees', 'nominations_table']::public.organiser_role[]);
$$;

create or replace function public.can_nominate_any()
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_admin()
      or public.has_organiser_role(null, array['nominations_referees', 'nominations_table']::public.organiser_role[]);
$$;

revoke execute on function public.has_organiser_role(text, public.organiser_role[]) from anon;
revoke execute on function public.can_manage_organiser(text) from anon;

-- ---------------------------------------------------------------------------
-- Reading: own roles; organiser admins see their organiser; the owner sees all.

alter table public.organiser_roles enable row level security;
create policy "read" on public.organiser_roles for select to authenticated
  using (user_id = auth.uid() or public.can_manage_organiser(organiser));
-- no insert/update/delete policies: only through grant/revoke below

alter table public.role_changes enable row level security;
create policy "read" on public.role_changes for select to authenticated
  using (public.is_master_admin() or (organiser is not null and public.can_manage_organiser(organiser)));

revoke all on public.organiser_roles, public.role_changes from anon;

-- ---------------------------------------------------------------------------
-- Granting and revoking

create or replace function public.grant_organiser_role(
  p_user uuid, p_organiser text, p_role public.organiser_role, p_city text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  v_city text := nullif(btrim(coalesce(p_city, '')), '');
begin
  if not public.can_manage_organiser(p_organiser) then
    raise exception 'Nu puteți acorda roluri în acest organizator';
  end if;
  -- nobody grants a role at their own level or above: organiser admins only by the owner
  if p_role = 'organiser_admin' and not public.is_master_admin() then
    raise exception 'Doar proprietarul platformei numește administratori de organizator';
  end if;
  if p_role <> 'nominations_table' then v_city := null; end if;

  insert into public.organiser_roles (organiser, user_id, role, city, granted_by)
  values (p_organiser, p_user, p_role, v_city, auth.uid())
  on conflict (organiser, user_id, role) do update set city = excluded.city, granted_by = excluded.granted_by, granted_at = now()
  returning id into v_id;

  insert into public.role_changes (actor_id, actor_name, target_id, target_name, organiser, role, action, city)
  select auth.uid(), (select full_name from public.profiles where id = auth.uid()),
         p_user, (select full_name from public.profiles where id = p_user), p_organiser, p_role::text, 'grant', v_city;
  return v_id;
end;
$$;

create or replace function public.revoke_organiser_role(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare r public.organiser_roles;
begin
  select * into r from public.organiser_roles where id = p_id;
  if not found then return; end if;
  if not public.can_manage_organiser(r.organiser)
     or (r.role = 'organiser_admin' and not public.is_master_admin()) then
    raise exception 'Nu puteți retrage acest rol';
  end if;
  delete from public.organiser_roles where id = p_id;
  insert into public.role_changes (actor_id, actor_name, target_id, target_name, organiser, role, action, city)
  select auth.uid(), (select full_name from public.profiles where id = auth.uid()),
         r.user_id, (select full_name from public.profiles where id = r.user_id), r.organiser, r.role::text, 'revoke', r.city;
end;
$$;

revoke execute on function public.grant_organiser_role(uuid, text, public.organiser_role, text) from anon;
revoke execute on function public.revoke_organiser_role(uuid) from anon;

-- ---------------------------------------------------------------------------
-- Moving the current accounts over

-- regional admins -> competition managers of their region
insert into public.organiser_roles (organiser, user_id, role)
select p.region::text, p.id, 'competition_manager' from public.profiles p
 where p.role = 'regional_admin' and p.region is not null
on conflict do nothing;

-- Nomination alerts and "De rezolvat" follow the nominations roles. Keep what admins
-- followed until now in regions that use nominations: referees region-wide, table
-- officials in their own city.
insert into public.organiser_roles (organiser, user_id, role, city)
select p.region::text, p.id, r.role, case when r.role = 'nominations_table' then nullif(btrim(p.city), '') end
  from public.profiles p
 cross join (values ('nominations_referees'::public.organiser_role), ('nominations_table'::public.organiser_role)) r(role)
  left join public.region_settings s on s.region = p.region
 where p.role in ('master_admin', 'regional_admin') and p.region is not null and coalesce(s.nominations, true)
   and (r.role = 'nominations_referees' or nullif(btrim(p.city), '') is not null)
on conflict do nothing;

-- nomination delegates (not admins) -> nominations of referees and table officials in their region
-- (table officials limited to their city, as their alerts were)
insert into public.organiser_roles (organiser, user_id, role, city)
select p.region::text, p.id, r.role, case when r.role = 'nominations_table' then nullif(btrim(p.city), '') end
  from public.profiles p
 cross join (values ('nominations_referees'::public.organiser_role), ('nominations_table'::public.organiser_role)) r(role)
 where p.can_nominate and p.role = 'user' and p.region is not null
on conflict do nothing;

insert into public.role_changes (target_id, target_name, organiser, role, action)
select r.user_id, p.full_name, r.organiser, r.role::text, 'migrate'
  from public.organiser_roles r join public.profiles p on p.id = r.user_id;

update public.profiles set role = 'user' where role = 'regional_admin';
update public.profiles set can_nominate = false where can_nominate and role <> 'master_admin';

-- ---------------------------------------------------------------------------
-- Accounts: only the owner and organiser admins (not competition managers)

create or replace function public.can_manage_users()
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_master_admin()
      or public.has_organiser_role(null, array['organiser_admin']::public.organiser_role[]);
$$;
revoke execute on function public.can_manage_users() from anon;

drop policy if exists "admin_insert" on public.profiles;
drop policy if exists "admin_update" on public.profiles;
create policy "admin_insert" on public.profiles for insert to authenticated with check (public.can_manage_users());
create policy "admin_update" on public.profiles for update to authenticated
  using (public.can_manage_users()) with check (public.can_manage_users());

-- invoker rights on purpose: current_user tells a logged-in user from the service role
create or replace function public.protect_profile_role()
returns trigger language plpgsql set search_path = '' as $$
begin
  if current_user not in ('authenticated', 'anon') then
    return new; -- service role / migrations
  end if;
  if (new.role is distinct from old.role or new.can_nominate is distinct from old.can_nominate)
     and not public.is_master_admin() then
    raise exception 'Doar proprietarul platformei poate schimba acest rol';
  end if;
  if (new.email, new.region, new.is_referee, new.is_table_official)
       is distinct from (old.email, old.region, old.is_referee, old.is_table_official)
     and not public.can_manage_users() then
    raise exception 'Nu puteți modifica aceste date';
  end if;
  if old.id <> auth.uid() and old.role <> 'user' and not public.is_master_admin() then
    raise exception 'Nu puteți modifica un administrator';
  end if;
  return new;
end;
$$;
