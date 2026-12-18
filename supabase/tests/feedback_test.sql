-- In-app feedback: anyone signed in sends as themselves; only the platform owner reads / resolves. Rolled back.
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

insert into auth.users (id, email, instance_id, aud, role) values
 ('00000000-0000-0000-0000-0000000000f1','user.fb@t.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000000f2','other.fb@t.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000000f3','owner.fb@t.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated');
update profiles set role = 'master_admin' where id = '00000000-0000-0000-0000-0000000000f3';

set local role authenticated;

-- a user sends a message as themselves
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1');
insert into feedback (user_id, kind, message, page) values ('00000000-0000-0000-0000-0000000000f1', 'bug', 'Nu pot salva lotul', '/meci/x');
select pg_temp.expect_fail($$insert into feedback (user_id, kind, message) values ('00000000-0000-0000-0000-0000000000f2', 'idea', 'în numele altuia')$$, 'send as someone else');
select pg_temp.expect_fail($$insert into feedback (user_id, kind, message, resolved_at) values ('00000000-0000-0000-0000-0000000000f1', 'idea', 'deja rezolvat', now())$$, 'send already resolved');
select pg_temp.expect_fail($$insert into feedback (user_id, kind, message) values ('00000000-0000-0000-0000-0000000000f1', 'spam', 'tip greșit')$$, 'unknown kind');
select pg_temp.check((select count(*) from feedback) = 0, 'sender cannot read messages (not even their own)');

-- another user cannot read or resolve it
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f2');
select pg_temp.check((select count(*) from feedback) = 0, 'other user sees nothing');
update feedback set resolved_at = now();
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f3');
select pg_temp.check((select count(*) from feedback where resolved_at is null) = 1, 'other user could not resolve');

-- the owner reads and resolves
select pg_temp.check((select count(*) from feedback where message = 'Nu pot salva lotul' and page = '/meci/x') = 1, 'owner reads');
update feedback set resolved_at = now(), resolved_by = '00000000-0000-0000-0000-0000000000f3';
select pg_temp.check((select count(*) from feedback where resolved_at is not null) = 1, 'owner resolves');

-- anonymous visitors cannot send
reset role;
set local role anon;
select pg_temp.expect_fail($$insert into feedback (kind, message) values ('bug', 'anonim')$$, 'anonymous send');

reset role;
select 'feedback: all checks passed' as result;
rollback;
