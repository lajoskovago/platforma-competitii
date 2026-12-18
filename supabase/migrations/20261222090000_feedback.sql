-- =============================================================================
-- In-app feedback: "Ceva nu merge" / "Am o idee", sent from any page of the app.
-- The page and the device (browser, screen size) are attached automatically.
-- Anyone signed in can send; only the platform owner reads and resolves them.
-- =============================================================================

create table public.feedback (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid references public.profiles (id) on delete set null default auth.uid(),
  kind        text not null check (kind in ('bug', 'idea')),
  message     text not null check (length(trim(message)) between 3 and 2000),
  page        text check (page is null or length(page) <= 300),
  device      text check (device is null or length(device) <= 500),
  created_at  timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references public.profiles (id) on delete set null
);
create index feedback_open_idx on public.feedback (created_at desc) where resolved_at is null;

alter table public.feedback enable row level security;

-- send: only as oneself, never already resolved
create policy "send" on public.feedback for insert to authenticated
  with check (user_id = auth.uid() and resolved_at is null and resolved_by is null);
-- read and resolve: platform owner only
create policy "owner_read" on public.feedback for select to authenticated
  using (public.is_master_admin());
create policy "owner_resolve" on public.feedback for update to authenticated
  using (public.is_master_admin()) with check (public.is_master_admin());
create policy "owner_delete" on public.feedback for delete to authenticated
  using (public.is_master_admin());

grant select, insert, update, delete on public.feedback to authenticated;
