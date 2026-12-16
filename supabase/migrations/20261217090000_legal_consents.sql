-- Legal: acceptance of the terms / privacy policy, the club's confirmation that it may enter
-- its players' data, and the parent's (or adult player's) agreement, signed on the coach's phone.

alter table public.profiles
  add column terms_accepted_at timestamptz,
  add column terms_version text,
  add column club_data_confirmed_at timestamptz;

-- The user accepts the current terms (version = date of the texts, see src/lib/legal.ts).
create function public.accept_terms(p_version text)
returns void language sql security definer set search_path = '' as $$
  update public.profiles set terms_accepted_at = now(), terms_version = p_version where id = auth.uid();
$$;

-- A club manager / coach confirms once that the club has a legal basis (parents' agreement)
-- for the players' data it enters.
create function public.confirm_club_data()
returns void language sql security definer set search_path = '' as $$
  update public.profiles set club_data_confirmed_at = now() where id = auth.uid();
$$;

revoke execute on function public.accept_terms(text) from anon, public;
revoke execute on function public.confirm_club_data() from anon, public;
grant execute on function public.accept_terms(text) to authenticated;
grant execute on function public.confirm_club_data() to authenticated;

-- -----------------------------------------------------------------------------
-- Parental agreement per player (or the player's own, when 18+)
-- -----------------------------------------------------------------------------
create table public.player_consents (
  id            uuid primary key default gen_random_uuid(),
  player_id     uuid not null references public.players (id) on delete cascade,
  signer_name   text not null check (length(trim(signer_name)) between 3 and 120),
  relationship  text not null check (relationship in ('parent', 'guardian', 'player')),
  signer_phone  text check (signer_phone is null or length(signer_phone) <= 30),
  version       text not null,
  image         text not null check (image like 'data:image/png;base64,%' and length(image) < 300000),
  collected_by  uuid references public.profiles (id) on delete set null,
  signed_at     timestamptz not null default now(),
  revoked_at    timestamptz,
  revoked_by    uuid references public.profiles (id) on delete set null
);
create index player_consents_player_idx on public.player_consents (player_id);

alter table public.player_consents enable row level security;
revoke all on public.player_consents from anon;

-- the club's people and admins; officials do not need it
create policy "read" on public.player_consents for select to authenticated
  using (exists (select 1 from public.players p where p.id = player_id and public.can_manage_club_players(p.club_id)));
create policy "club_insert" on public.player_consents for insert to authenticated
  with check (
    collected_by = auth.uid() and revoked_at is null and revoked_by is null
    and exists (select 1 from public.players p where p.id = player_id and public.can_manage_club_players(p.club_id)));
-- no update policy: a signed agreement cannot be changed, only withdrawn (function below)
create policy "admin_delete" on public.player_consents for delete to authenticated
  using (public.is_admin());

-- Withdraw an agreement (the parent asked for it); the record is kept with the date.
create function public.revoke_player_consent(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.player_consents c join public.players p on p.id = c.player_id
                  where c.id = p_id and public.can_manage_club_players(p.club_id)) then
    raise exception 'Nu aveți drept asupra acestui acord.' using errcode = '42501';
  end if;
  update public.player_consents set revoked_at = now(), revoked_by = auth.uid()
   where id = p_id and revoked_at is null;
end $$;
revoke execute on function public.revoke_player_consent(uuid) from anon, public;
grant execute on function public.revoke_player_consent(uuid) to authenticated;
