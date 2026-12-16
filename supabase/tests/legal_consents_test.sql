-- Terms acceptance, club confirmation and parental agreements. Transaction, rolled back.
begin;
create or replace function pg_temp.as_user(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role','authenticated')::text, true);
$$;
create or replace function pg_temp.expect_fail(sql text, label text) returns void language plpgsql as $$
begin
  begin execute sql; exception when others then return; end;
  raise exception 'FAIL (should have been refused): %', label;
end $$;
create or replace function pg_temp.check(cond boolean, label text) returns void language plpgsql as $$
begin if not coalesce(cond, false) then raise exception 'FAIL: %', label; end if; end $$;

-- a coach of U-BT Gri, a coach of another club, a table official, an admin
insert into auth.users (id, email, instance_id, aud, role) values
 ('00000000-0000-0000-0000-0000000000f1','coach.c@t.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000000f2','other.c@t.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000000f3','official.c@t.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000000f4','admin.c@t.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated');
update profiles set is_table_official = true, region = 'SR5' where id = '00000000-0000-0000-0000-0000000000f3';
update profiles set role = 'master_admin' where id = '00000000-0000-0000-0000-0000000000f4';
insert into team_coaches (team_id, user_id) select id, '00000000-0000-0000-0000-0000000000f1' from teams where name = 'U-BT Gri' and category_id = (select id from categories where code = 'U10M');
insert into team_coaches (team_id, user_id) select id, '00000000-0000-0000-0000-0000000000f2' from teams where name = 'BeSport Basketball' and category_id = (select id from categories where code = 'U10M');
create temp table pl as
  with i as (
    insert into players (first_name, last_name, birth_date, gender, club_id)
    select 'Ana', 'Consimtamant', '2014-05-01', 'F', club_id from teams where name = 'U-BT Gri' limit 1
    returning id)
  select id from i;
grant select on pl to authenticated;

set local role authenticated;

-- terms and club confirmation: only on one's own profile
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1');
select accept_terms('2026-12-17');
select confirm_club_data();
reset role;
select pg_temp.check((select terms_version = '2026-12-17' and terms_accepted_at is not null and club_data_confirmed_at is not null
                        from profiles where id = '00000000-0000-0000-0000-0000000000f1'), 'own acceptance saved');
select pg_temp.check((select terms_version is null from profiles where id = '00000000-0000-0000-0000-0000000000f2'), 'others untouched');
set local role authenticated;

-- the coach collects the agreement (as himself only)
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1');
insert into player_consents (player_id, signer_name, relationship, version, image, collected_by)
  select id, 'Maria Consimtamant', 'parent', '2026-12-17', 'data:image/png;base64,AAAA', '00000000-0000-0000-0000-0000000000f1' from pl;
select pg_temp.expect_fail($q$insert into player_consents (player_id, signer_name, relationship, version, image, collected_by)
  select id, 'X Y Z', 'parent', 'v', 'data:image/png;base64,A', '00000000-0000-0000-0000-0000000000f2' from pl$q$, 'collected as someone else');
select pg_temp.expect_fail($q$insert into player_consents (player_id, signer_name, relationship, version, image, collected_by)
  select id, 'X Y Z', 'uncle', 'v', 'data:image/png;base64,A', '00000000-0000-0000-0000-0000000000f1' from pl$q$, 'bad relationship');
select pg_temp.expect_fail($q$insert into player_consents (player_id, signer_name, relationship, version, image, collected_by)
  select id, 'X Y Z', 'parent', 'v', 'not-an-image', '00000000-0000-0000-0000-0000000000f1' from pl$q$, 'image must be a PNG');
select pg_temp.check((select count(*) from player_consents) = 1, 'coach sees the agreement');
-- a signed agreement cannot be edited
update player_consents set signer_name = 'Altcineva';
select pg_temp.check((select signer_name from player_consents) = 'Maria Consimtamant', 'no edits');

-- another club's coach and officials neither see nor add nor revoke
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f2');
select pg_temp.check((select count(*) from player_consents) = 0, 'other club sees nothing');
select pg_temp.expect_fail($q$insert into player_consents (player_id, signer_name, relationship, version, image, collected_by)
  select id, 'X Y Z', 'parent', 'v', 'data:image/png;base64,A', '00000000-0000-0000-0000-0000000000f2' from pl$q$, 'other club adds');
reset role;
create temp table c as select id from player_consents;
grant select on c to authenticated;
set local role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f2');
select pg_temp.expect_fail($q$select revoke_player_consent((select id from c))$q$, 'other club revokes');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f3');
select pg_temp.check((select count(*) from player_consents) = 0, 'officials do not see agreements');

-- the coach records the withdrawal: kept, with the date
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1');
select revoke_player_consent((select id from c));
select pg_temp.check((select revoked_at is not null and revoked_by = '00000000-0000-0000-0000-0000000000f1' from player_consents), 'revoked');
-- only admins delete
delete from player_consents;
select pg_temp.check((select count(*) from player_consents) = 1, 'coach cannot delete');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f4');
delete from player_consents;
select pg_temp.check((select count(*) from player_consents) = 0, 'admin deletes');

reset role;
set local role anon;
select pg_temp.expect_fail($q$select * from player_consents$q$, 'anon reads');
select pg_temp.expect_fail($q$select accept_terms('x')$q$, 'anon accepts terms');
reset role;

select 'legal_consents_test: OK';
rollback;
