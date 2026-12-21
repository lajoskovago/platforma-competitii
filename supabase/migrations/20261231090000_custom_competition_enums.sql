-- Custom championships (outside organisers, e.g. an amateur league): new enum values.
-- Separate migration: a new enum value cannot be used in the transaction that adds it.
alter type public.game_competition add value if not exists 'custom';
alter type public.category_scope add value if not exists 'custom';
