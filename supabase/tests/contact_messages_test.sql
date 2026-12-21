-- Contact messages: only the platform owner reads them; nobody inserts directly. Rolled back.
begin;
create or replace function pg_temp.as_user(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role','authenticated')::text, true);
$$;
create or replace function pg_temp.check(cond boolean, label text) returns void language plpgsql as $$
begin if not coalesce(cond, false) then raise exception 'FAIL: %', label; end if; end $$;

insert into auth.users (id, email, instance_id, aud, role) values
 ('00000000-0000-0000-0000-0000000008c1','owner@cm.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000008c2','user@cm.ro','00000000-0000-0000-0000-000000000000','authenticated','authenticated');
update profiles set role = 'master_admin' where id = '00000000-0000-0000-0000-0000000008c1';
insert into contact_messages (topic, name, email, message) values ('organizer', 'Test', 'a@b.ro', 'Vrem FiveCourt pentru liga noastră');

set local role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000008c2');
select pg_temp.check((select count(*) = 0 from contact_messages), 'user sees no messages');
do $$ begin
  insert into contact_messages (topic, name, email, message) values ('other', 'X', 'x@y.ro', 'mesaj de test aici');
  raise exception 'FAIL: user inserted directly';
exception when insufficient_privilege then null; end $$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000008c1');
select pg_temp.check((select count(*) = 1 from contact_messages), 'owner sees the message');
update contact_messages set answered_at = now(), answered_by = '00000000-0000-0000-0000-0000000008c1';
select pg_temp.check((select answered_at is not null from contact_messages), 'owner marks answered');

reset role;
set local role anon;
do $$ begin
  perform count(*) from contact_messages;
  raise exception 'FAIL: anon read';
exception when insufficient_privilege then null; end $$;
reset role;
select 'contact_messages_test: ok';
rollback;
