-- officials correcting the starting five after the start: at most 5 starters per team;
-- a player taken out of the starting five keeps "in the game" only from their first action
create or replace function public.check_sheet_player()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.name := trim(new.name);
  if tg_op = 'INSERT' and (select count(*) from public.sheet_players
                            where sheet_id = new.sheet_id and side = new.side) >= 12 then
    raise exception 'O echipă poate avea cel mult 12 jucători pe foaia de joc';
  end if;
  if new.is_starter and (tg_op = 'INSERT' or not old.is_starter)
     and (select count(*) from public.sheet_players
           where sheet_id = new.sheet_id and side = new.side and is_starter and id <> new.id) >= 5 then
    raise exception 'Echipa are deja 5 jucători de start: scoateți întâi pe unul dintre ei';
  end if;
  if new.is_starter then
    new.entered_period := 1;
  elsif tg_op = 'UPDATE' and old.is_starter then
    -- no longer a starter (officials corrected the list): in the game from the first action, if any
    new.entered_period := (select min(period) from public.sheet_events where sheet_player_id = new.id);
  end if;
  return new;
end $$;
