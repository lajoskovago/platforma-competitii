-- =============================================================================
-- Public contact form ("Contact"): organisers who want FiveCourt, advertisers, press,
-- support. Anyone can write (no account needed); messages are inserted by the server
-- (spam checks, rate limit by a hashed IP) and only the platform owner reads them.
-- =============================================================================

create table public.contact_messages (
  id           uuid primary key default gen_random_uuid(),
  topic        text not null check (topic in ('organizer', 'ads', 'press', 'support', 'other')),
  name         text not null check (length(btrim(name)) between 2 and 120),
  email        text not null check (length(email) <= 200 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone        text check (phone is null or length(phone) <= 40),
  organisation text check (organisation is null or length(organisation) <= 200),
  message      text not null check (length(btrim(message)) between 10 and 4000),
  user_id      uuid references public.profiles (id) on delete set null,
  ip_hash      text check (ip_hash is null or length(ip_hash) <= 80),
  created_at   timestamptz not null default now(),
  answered_at  timestamptz,
  answered_by  uuid references public.profiles (id) on delete set null
);
create index contact_messages_open_idx on public.contact_messages (created_at desc) where answered_at is null;
create index contact_messages_ip_idx on public.contact_messages (ip_hash, created_at desc);

alter table public.contact_messages enable row level security;

-- no insert policy: the server inserts with the service key after its checks
create policy "owner_read" on public.contact_messages for select to authenticated
  using (public.is_master_admin());
create policy "owner_update" on public.contact_messages for update to authenticated
  using (public.is_master_admin()) with check (public.is_master_admin());
create policy "owner_delete" on public.contact_messages for delete to authenticated
  using (public.is_master_admin());

revoke all on public.contact_messages from anon, authenticated;
grant select, update, delete on public.contact_messages to authenticated;
