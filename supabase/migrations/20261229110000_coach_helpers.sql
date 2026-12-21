-- =============================================================================
-- Coach helpers:
--  1. a player's shirt number is remembered from the last list it was used on
--  2. coach_notices: which reminders were already sent (list not ready, medical expiring...)
--  3. consent_links: a link the coach sends to a parent, who signs the agreement on
--     their own phone (public page, by token)
-- =============================================================================

-- 1. remember shirt numbers
create or replace function public.remember_jersey_number()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if nullif(btrim(coalesce(new.jersey_number, '')), '') is not null then
    update public.players set jersey_number = new.jersey_number
     where id = new.player_id and jersey_number is distinct from new.jersey_number;
  end if;
  return new;
end $$;

drop trigger if exists game_rosters_remember_number on public.game_rosters;
create trigger game_rosters_remember_number after insert or update of jersey_number on public.game_rosters
  for each row execute function public.remember_jersey_number();
drop trigger if exists team_list_players_remember_number on public.team_list_players;
create trigger team_list_players_remember_number after insert or update of jersey_number on public.team_list_players
  for each row execute function public.remember_jersey_number();

-- 2. reminders already sent (server only)
create table public.coach_notices (
  key     text primary key check (length(key) <= 200),
  sent_at timestamptz not null default now()
);
alter table public.coach_notices enable row level security;
revoke all on public.coach_notices from anon, authenticated;

-- 3. agreement links for parents
create table public.consent_links (
  token      text primary key default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  player_id  uuid not null references public.players (id) on delete cascade,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '14 days',
  used_at    timestamptz
);
create index consent_links_player_idx on public.consent_links (player_id);
alter table public.consent_links enable row level security;

create policy "club_read" on public.consent_links for select to authenticated
  using (exists (select 1 from public.players p where p.id = player_id and public.can_manage_club_players(p.club_id)));
create policy "club_create" on public.consent_links for insert to authenticated
  with check (created_by = auth.uid() and used_at is null
              and exists (select 1 from public.players p where p.id = player_id and public.can_manage_club_players(p.club_id)));
revoke all on public.consent_links from anon, authenticated;
grant select, insert on public.consent_links to authenticated;

-- the reminder job (service key) checks whether a list is signed
grant execute on function public.roster_signed(uuid, uuid) to service_role;
