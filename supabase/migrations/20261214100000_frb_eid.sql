-- FRB eID (the digital licence card, get.yourpass.eu): the link from the card's QR code, and the card's
-- data as last read from it (without the CNP), shown as a card next to the 12-player lists.

alter table public.players
  add column frb_eid_url        text check (frb_eid_url is null
                                            or frb_eid_url ~ '^https://get\.yourpass\.eu/[0-9a-fA-F-]{36}$'),
  add column frb_eid            jsonb,
  add column frb_eid_checked_at timestamptz;

-- the cached card is written by the server only (it reads the official page); the link by the club
create function public.players_protect_eid_cache()
returns trigger language plpgsql set search_path = '' as $$
begin
  if current_user = 'authenticated'
     and (new.frb_eid is distinct from old.frb_eid or new.frb_eid_checked_at is distinct from old.frb_eid_checked_at) then
    new.frb_eid := old.frb_eid;
    new.frb_eid_checked_at := old.frb_eid_checked_at;
  end if;
  if new.frb_eid_url is distinct from old.frb_eid_url and current_user = 'authenticated' then
    -- a new card: the old cached data no longer applies
    new.frb_eid := null;
    new.frb_eid_checked_at := null;
  end if;
  return new;
end $$;
create trigger players_protect_eid_cache before update on public.players
  for each row execute function public.players_protect_eid_cache();
