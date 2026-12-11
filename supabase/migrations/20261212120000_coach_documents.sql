-- =============================================================================
-- Coach documents: the FRB coach licence (number, season visa "valid until",
-- front / back files) and the "carnet de antrenor" (files only).
-- The coach uploads them; files live in a private bucket served by the app.
-- Who may open them: the coach, admins, managers of the clubs the coach works
-- for, and the referees / table officials of games the coach's teams play.
-- =============================================================================

create table public.coach_documents (
  user_id     uuid not null references public.profiles (id) on delete cascade,
  kind        text not null check (kind in ('licence', 'card')),
  number      text check (number is null or length(trim(number)) between 1 and 30),
  valid_until date,
  updated_at  timestamptz not null default now(),
  primary key (user_id, kind),
  check (kind = 'licence' or valid_until is null)
);

create table public.coach_document_files (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null,
  kind        text not null,
  path        text not null unique,
  mime        text not null,
  size        int not null,
  uploaded_at timestamptz not null default now(),
  foreign key (user_id, kind) references public.coach_documents (user_id, kind) on delete cascade
);
create index on public.coach_document_files (user_id, kind);

-- at most 4 files per document (front, back, ...)
create function public.check_coach_document_file()
returns trigger language plpgsql set search_path = '' as $$
begin
  if (select count(*) from public.coach_document_files where user_id = new.user_id and kind = new.kind) >= 4 then
    raise exception 'Cel mult 4 fișiere pentru un document';
  end if;
  return new;
end $$;
create trigger check_coach_document_file before insert on public.coach_document_files
  for each row execute function public.check_coach_document_file();

create function public.can_view_coach_documents(p_user_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select p_user_id = auth.uid()
      or public.is_admin()
      or exists (select 1 from public.team_coaches tc join public.teams t on t.id = tc.team_id
                  where tc.user_id = p_user_id and t.club_id in (select club_id from public.club_managers where user_id = auth.uid()))
      or exists (select 1 from public.team_coaches tc
                   join public.games g on tc.team_id in (g.home_team_id, g.away_team_id)
                  where tc.user_id = p_user_id and public.is_game_official(g.id));
$$;
revoke execute on function public.can_view_coach_documents(uuid) from anon, public;
grant execute on function public.can_view_coach_documents(uuid) to authenticated;

alter table public.coach_documents enable row level security;
alter table public.coach_document_files enable row level security;
create policy "read" on public.coach_documents for select to authenticated using (public.can_view_coach_documents(user_id));
create policy "own_write" on public.coach_documents for all to authenticated
  using (user_id = auth.uid() or public.is_admin()) with check (user_id = auth.uid() or public.is_admin());
create policy "read" on public.coach_document_files for select to authenticated using (public.can_view_coach_documents(user_id));
-- files are added / removed by the server (it also writes the storage object)
grant select, insert, update, delete on public.coach_documents to authenticated;
grant select on public.coach_document_files to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('coach-documents', 'coach-documents', false, 5242880,
        array['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
