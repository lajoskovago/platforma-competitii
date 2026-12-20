-- Waiting games written as "Câștigătoare - meci 1", "Invinsa jocul 2", ... Transaction, rolled back.
begin;
create or replace function pg_temp.check(cond boolean, label text) returns void language plpgsql as $$
begin if not coalesce(cond, false) then raise exception 'FAIL: %', label; end if; end $$;

select pg_temp.check(public.placeholder_ref('Câștigătoare - meci 1') = 'W:G1', 'parse winner meci 1');
select pg_temp.check(public.placeholder_ref('Invinsa jocul 2') = 'L:G2', 'parse loser jocul 2');
select pg_temp.check(public.placeholder_ref('Câștigătoarea semifinalei 2') = 'W:SF2', 'parse semifinal');
select pg_temp.check(public.placeholder_ref('Învinsă SF1') = 'L:SF1', 'parse SF1');
select pg_temp.check(public.placeholder_ref('Pierzătoare M3') = 'L:G3', 'parse M3');
select pg_temp.check(public.placeholder_ref('Locul 1 Grupa A') is null, 'not a placeholder');

insert into clubs (id, name) values ('00000000-0000-0000-0000-00000000c1b1', 'Club PH test');
insert into tournaments (id, name, number, category_id)
  select '00000000-0000-0000-0000-0000000000f1', 'PH test', 98, id from categories where scope = 'regional' limit 1;
insert into groups (id, tournament_id, name) values
  ('00000000-0000-0000-0000-0000000000f2', '00000000-0000-0000-0000-0000000000f1', 'Grupa PH');
insert into teams (id, name, club_id, category_id)
  select v.id::uuid, v.name, '00000000-0000-0000-0000-00000000c1b1', t.category_id
    from tournaments t,
         (values ('00000000-0000-0000-0000-00000000001a', 'A'), ('00000000-0000-0000-0000-00000000001b', 'B'),
                 ('00000000-0000-0000-0000-00000000001c', 'C'), ('00000000-0000-0000-0000-00000000001d', 'D')) v(id, name)
   where t.id = '00000000-0000-0000-0000-0000000000f1';
insert into group_teams (group_id, team_id)
  select '00000000-0000-0000-0000-0000000000f2', id from teams where club_id = '00000000-0000-0000-0000-00000000c1b1';
-- like Oradea, 20 Dec: two games without names, then the games of the losers and of the winners
insert into games (id, group_id, competition, starts_at, home_team_id, away_team_id, home_label, away_label) values
 ('00000000-0000-0000-0000-0000000006f1', '00000000-0000-0000-0000-0000000000f2', 'regional', now(),
  '00000000-0000-0000-0000-00000000001a', '00000000-0000-0000-0000-00000000001b', null, null),
 ('00000000-0000-0000-0000-0000000006f2', '00000000-0000-0000-0000-0000000000f2', 'regional', now() + interval '1 hour',
  '00000000-0000-0000-0000-00000000001c', '00000000-0000-0000-0000-00000000001d', null, null),
 ('00000000-0000-0000-0000-0000000006f3', '00000000-0000-0000-0000-0000000000f2', 'regional', now() + interval '2 hour',
  null, null, 'Învinsă - meci 1', 'Invinsa meci 2'),
 ('00000000-0000-0000-0000-0000000006f4', '00000000-0000-0000-0000-0000000000f2', 'regional', now() + interval '3 hour',
  null, null, 'Câștigătoare - meci 2', 'Câștigătoare - meci 1');

update games set status = 'played', home_score = 17, away_score = 29 where id = '00000000-0000-0000-0000-0000000006f1';
select pg_temp.check((select away_team_id = '00000000-0000-0000-0000-00000000001b' and home_team_id is null
                        from games where id = '00000000-0000-0000-0000-0000000006f4'), 'winner meci 1 in the final');
select pg_temp.check((select home_team_id = '00000000-0000-0000-0000-00000000001a'
                        from games where id = '00000000-0000-0000-0000-0000000006f3'), 'loser meci 1');
update games set status = 'played', home_score = 28, away_score = 21 where id = '00000000-0000-0000-0000-0000000006f2';
select pg_temp.check((select home_team_id = '00000000-0000-0000-0000-00000000001c'
                        from games where id = '00000000-0000-0000-0000-0000000006f4'), 'winner meci 2 in the final');
select pg_temp.check((select away_team_id = '00000000-0000-0000-0000-00000000001d'
                        from games where id = '00000000-0000-0000-0000-0000000006f3'), 'loser meci 2');

-- placeholder typed after the result: filled at once
update games set home_team_id = null, home_label = 'Castigatoare jocul 2' where id = '00000000-0000-0000-0000-0000000006f4';
select pg_temp.check((select home_team_id = '00000000-0000-0000-0000-00000000001c'
                        from games where id = '00000000-0000-0000-0000-0000000006f4'), 'placeholder typed later');

-- games numbered by their name win over the start-time order
update games set label = 'Meci 1' where id = '00000000-0000-0000-0000-0000000006f2';
update games set label = 'Meci 2' where id = '00000000-0000-0000-0000-0000000006f1';
select pg_temp.check((select away_team_id = '00000000-0000-0000-0000-00000000001c'
                        and home_team_id = '00000000-0000-0000-0000-00000000001b'
                        from games where id = '00000000-0000-0000-0000-0000000006f4'), 'named games');

-- a result removed: the side waits again; a team picked by hand stays
update games set home_label = null where id = '00000000-0000-0000-0000-0000000006f3';
update games set status = 'scheduled', home_score = null, away_score = null where id = '00000000-0000-0000-0000-0000000006f2';
select pg_temp.check((select away_team_id is null from games where id = '00000000-0000-0000-0000-0000000006f4'),
                     'removed result empties the side');
select pg_temp.check((select home_team_id = '00000000-0000-0000-0000-00000000001d'
                        from games where id = '00000000-0000-0000-0000-0000000006f3'), 'manual team kept');

rollback;
select 'placeholder_games_test OK';
