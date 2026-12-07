-- CHRONUS: enforce one private character sheet per authenticated player.
-- Applied after verifying that all existing rows have a non-null user_id
-- and no user_id owns more than one row.
ALTER TABLE public.characters
  ALTER COLUMN user_id SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS characters_one_per_user_uidx
  ON public.characters (user_id);
