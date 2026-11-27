-- Order of the teams in a group (1 = strongest), set when the groups of the next tournament
-- are formed from the previous one. The program generator uses it as the default order
-- (semifinals 1 vs 4, 2 vs 3). Null = no order (alphabetical).
alter table public.group_teams add column if not exists seed int check (seed is null or seed > 0);
