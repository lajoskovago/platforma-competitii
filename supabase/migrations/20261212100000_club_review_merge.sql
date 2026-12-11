-- =============================================================================
-- New clubs from the public sign-up are marked for review by the admins, who
-- confirm them or merge them into an existing club (a duplicate such as
-- "CSM Oradea" / "C.S.M. Oradea").
-- =============================================================================

alter table public.clubs add column needs_review boolean not null default false;

-- Merge club p_from into p_into: teams, players, managers move; p_from is deleted.
-- Players keep their licences; the move is not recorded as a transfer.
create function public.merge_clubs(p_from uuid, p_into uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_from public.clubs;
  v_into public.clubs;
begin
  if not public.is_admin() then
    raise exception 'Doar administratorii pot uni cluburi';
  end if;
  if p_from = p_into then
    raise exception 'Alegeți un alt club';
  end if;
  select * into v_from from public.clubs where id = p_from;
  select * into v_into from public.clubs where id = p_into;
  if v_from.id is null or v_into.id is null then
    raise exception 'Clubul nu există';
  end if;
  if not public.is_master_admin()
     and (v_from.region is distinct from public.my_region() or v_into.region is distinct from public.my_region()) then
    raise exception 'Puteți uni doar cluburi din regiunea dvs.';
  end if;

  update public.teams set club_id = p_into where club_id = p_from;
  update public.players set club_id = p_into where club_id = p_from;
  -- a merge is not a transfer: drop the rows the player trigger just wrote
  delete from public.player_transfers
   where from_club_id = p_from and to_club_id = p_into and moved_at = now();
  insert into public.club_managers (club_id, user_id)
    select p_into, user_id from public.club_managers where club_id = p_from
  on conflict do nothing;
  delete from public.clubs where id = p_from;
end $$;
revoke execute on function public.merge_clubs(uuid, uuid) from anon, public;
grant execute on function public.merge_clubs(uuid, uuid) to authenticated;
