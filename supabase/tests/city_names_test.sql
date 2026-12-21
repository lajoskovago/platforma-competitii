-- City spellings: one key per city, standard spelling on save.
begin;
do $$
begin
  assert public.city_key('Cluj Napoca') = public.city_key('Cluj-Napoca'), 'cluj dash';
  assert public.city_key('TARGU MURES') = public.city_key('Târgu-Mureș'), 'targu caps';
  assert public.city_key('Tîrgu Mureș') = public.city_key('Targu Mures'), 'tirgu';
  assert public.city_key('Sighetu Marmației') = public.city_key('Sighetu Marmatiei'), 'sighet';
  assert public.canonical_city('cluj napoca') = 'Cluj-Napoca', 'canon cluj';
  assert public.canonical_city('TARGU-MURES') = 'Târgu Mureș', 'canon targu';
  assert public.canonical_city('Marosvásárhely Tirgu Mures') = 'Târgu Mureș', 'canon hu';
  assert public.canonical_city('SATU MARE') = 'Satu Mare', 'canon satu';
  assert public.canonical_city('  NOUA   LOCALITATE ') = 'Noua Localitate', 'caps tidy';
  assert public.canonical_city('Valea lui Mihai') = 'Valea lui Mihai', 'unknown kept';
end $$;
insert into public.gyms(name, city) values ('Sala test oras', 'cluj napoca');
do $$ begin
  assert (select city from public.gyms where name = 'Sala test oras') = 'Cluj-Napoca', 'trigger on gyms';
end $$;
select 'city_names_test: ok';
rollback;
