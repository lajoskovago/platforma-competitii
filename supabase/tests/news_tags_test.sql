-- News tags and links: tag counts, limits, what visitors read. Transaction, rolled back.
begin;
create or replace function pg_temp.expect_fail(sql text, label text) returns void language plpgsql as $$
begin
  begin execute sql; exception when others then return; end;
  raise exception 'FAIL (should have been refused): %', label;
end $$;
create or replace function pg_temp.check(cond boolean, label text) returns void language plpgsql as $$
begin if not coalesce(cond, false) then raise exception 'FAIL: %', label; end if; end $$;

delete from news;
insert into news (slug, title, body, published, published_at, tags, organiser, category_ids) values
  ('a', 'A', 'x', true, now() - interval '1 day', '{"Turneul 2","Anunț"}', 'SR5', array[(select id from categories limit 1)]),
  ('b', 'B', 'x', true, now() - interval '2 days', '{"Turneul 2"}', 'SR6', '{}'),
  ('c', 'C', 'x', false, now(), '{"Ciornă"}', null, '{}'),
  ('d', 'D', 'x', true, now() + interval '3 days', '{"Viitor"}', null, '{}');

select pg_temp.expect_fail($q$update news set tags = '{1,2,3,4,5,6,7,8,9,10,11}' where slug = 'a'$q$, 'more than 10 tags');

set local role anon;
-- only published, already visible news count
select pg_temp.check((select string_agg(tag || ':' || n, ',' order by n desc, tag) from news_tag_counts()) = 'Turneul 2:2,Anunț:1', 'tag counts');
select pg_temp.check((select count(*) from news where tags @> '{"Turneul 2"}') = 2, 'filter by tag');
select pg_temp.check((select count(*) from news where organiser = 'SR6') = 1, 'filter by organiser');
select pg_temp.check((select count(*) from news where category_ids @> array[(select category_id from public_categories limit 1)]) = 1, 'by championship');
select pg_temp.check((select count(*) from organisers) = 3, 'visitors read organisers');
select pg_temp.check((select count(*) from public_categories) > 0, 'visitors read championships');
select pg_temp.expect_fail($q$select * from categories$q$, 'visitors read the categories table');
reset role;

select 'ALL NEWS TAG TESTS PASSED' as result;
rollback;
