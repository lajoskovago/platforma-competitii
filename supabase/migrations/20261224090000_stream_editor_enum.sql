-- New organiser role (own migration: a new enum value cannot be used in the transaction that adds it).
alter type public.organiser_role add value if not exists 'stream_editor';
