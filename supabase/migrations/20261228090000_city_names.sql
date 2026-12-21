-- One spelling per city. People and admins type cities by hand ("Cluj Napoca", "Cluj-Napoca",
-- "TARGU MURES", "Tîrgu Mureș"...). Matching already ignored case, diacritics and dashes;
-- now "tirgu" = "targu" too, every stored city gets a standard spelling, and new ones are
-- snapped to it when saved.

create or replace function public.city_key(p text)
returns text language sql immutable set search_path = '' as $$
  select nullif(
    regexp_replace(
      regexp_replace(translate(lower(btrim(coalesce(p, ''))), 'ăâîșşțţáéíóöőúüű', 'aaissttaeiooouuu'), '[-\s]+', ' ', 'g'),
      '\mtirgu\M', 'targu', 'g'),
    '');
$$;

-- Standard spelling: known cities, otherwise the spelling most used by gyms, otherwise the
-- input with tidy spaces (and Title Case if it was typed all in capitals).
create or replace function public.canonical_city(p text)
returns text language plpgsql stable set search_path = '' as $$
declare
  v_key text := public.city_key(p);
  v text;
begin
  if v_key is null then return null; end if;
  v := case v_key
    when 'cluj napoca' then 'Cluj-Napoca'
    when 'cluj' then 'Cluj-Napoca'
    when 'targu mures' then 'Târgu Mureș'
    when 'marosvasarhely' then 'Târgu Mureș'
    when 'marosvasarhely targu mures' then 'Târgu Mureș'
    when 'satu mare' then 'Satu Mare'
    when 'baia mare' then 'Baia Mare'
    when 'sighetu marmatiei' then 'Sighetu Marmației'
    when 'sighet' then 'Sighetu Marmației'
    when 'oradea' then 'Oradea'
    when 'arad' then 'Arad'
    when 'zalau' then 'Zalău'
    when 'bistrita' then 'Bistrița'
    when 'floresti' then 'Florești'
    else null end;
  if v is not null then return v; end if;

  select g.city into v from public.gyms g
   where public.city_key(g.city) = v_key
   group by g.city order by count(*) desc, g.city limit 1;
  if v is not null then return v; end if;

  v := regexp_replace(btrim(p), '\s+', ' ', 'g');
  if v = upper(v) then v := initcap(lower(v)); end if;
  return v;
end $$;

create or replace function public.tidy_city()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.city is not null then new.city := public.canonical_city(new.city); end if;
  return new;
end $$;

drop trigger if exists gyms_tidy_city on public.gyms;
create trigger gyms_tidy_city before insert or update of city on public.gyms
  for each row execute function public.tidy_city();
drop trigger if exists profiles_tidy_city on public.profiles;
create trigger profiles_tidy_city before insert or update of city on public.profiles
  for each row execute function public.tidy_city();
drop trigger if exists organiser_roles_tidy_city on public.organiser_roles;
create trigger organiser_roles_tidy_city before insert or update of city on public.organiser_roles
  for each row execute function public.tidy_city();

-- existing data
update public.gyms set city = public.canonical_city(city) where city is distinct from public.canonical_city(city);
update public.profiles set city = public.canonical_city(city) where city is distinct from public.canonical_city(city);
update public.organiser_roles set city = public.canonical_city(city) where city is distinct from public.canonical_city(city);
