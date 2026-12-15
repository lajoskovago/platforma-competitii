-- International games (e.g. FIBA Eurocup): a new kind of standalone game. The value is added
-- in its own migration because a new enum value can't be used in the transaction that adds it.
alter type public.game_competition add value if not exists 'international';
