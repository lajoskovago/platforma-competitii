-- 1. Stream links: only whoever manages the game and the coaches / club managers of either
--    team. Referees and table officials no longer set them.
create or replace function public.set_game_stream(p_game_id uuid, p_url text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  g public.games%rowtype;
  v_url text := nullif(btrim(coalesce(p_url, '')), '');
begin
  select * into g from public.games where id = p_game_id;
  if not found then raise exception 'Meciul nu există.'; end if;
  if not (public.can_manage_game_row(g.competition, g.group_id, g.region, g.home_team_id, g.away_team_id)
          or (g.home_team_id is not null and public.can_act_for_team(g.home_team_id))
          or (g.away_team_id is not null and public.can_act_for_team(g.away_team_id))) then
    raise exception 'Nu puteți modifica transmisiunea acestui meci.';
  end if;
  if v_url is not null and v_url !~ '^https://[^[:space:]]+$' then
    raise exception 'Linkul trebuie să înceapă cu https://';
  end if;
  update public.games set stream_url = v_url where id = p_game_id;
end;
$$;
revoke all on function public.set_game_stream(uuid, text) from public, anon;
grant execute on function public.set_game_stream(uuid, text) to authenticated;

-- 2. Officials nominated on a game (pending or accepted) see the whole crew of that game,
--    including colleagues who have not answered yet or refused (until they are replaced).
drop policy "read_visible" on public.game_officials;
create policy "read_visible" on public.game_officials for select to authenticated
  using (
    user_id = auth.uid()
    or public.can_nominate_region(public.game_region(game_id))
    or (status = 'accepted' and public.can_view_game(game_id))
    or public.is_game_official(game_id)  -- security definer: no policy recursion
  );
