-- CHRONUS: retain prior character revisions for recovery and forensic audit.
-- Stores the OLD row before every meaningful update. No client-facing read/write
-- privileges are granted; access is reserved for trusted database operators.
BEGIN;

CREATE TABLE IF NOT EXISTS chronus_private.character_revision_history (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  character_id UUID NOT NULL,
  user_id UUID NOT NULL,
  revision BIGINT NOT NULL,
  character_name TEXT NOT NULL,
  data JSONB NOT NULL,
  row_updated_at TIMESTAMPTZ NOT NULL,
  captured_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  changed_by UUID
);

CREATE INDEX IF NOT EXISTS character_revision_history_lookup_idx
  ON chronus_private.character_revision_history (character_id, captured_at DESC, id DESC);

CREATE UNIQUE INDEX IF NOT EXISTS character_revision_history_character_revision_uidx
  ON chronus_private.character_revision_history (character_id, revision);

-- Seed a baseline for every existing sheet so the recovery journal starts with
-- a known version at installation time; later UPDATE/DELETE triggers add history.
INSERT INTO chronus_private.character_revision_history
  (character_id, user_id, revision, character_name, data, row_updated_at, changed_by)
SELECT c.id, c.user_id, c.revision, c.name, c.data, c.updated_at, NULL
FROM public.characters c
ON CONFLICT (character_id, revision) DO NOTHING;

ALTER TABLE chronus_private.character_revision_history ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE chronus_private.character_revision_history
  FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION chronus_private.capture_character_revision()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO chronus_private.character_revision_history
      (character_id, user_id, revision, character_name, data, row_updated_at, changed_by)
    VALUES
      (NEW.id, NEW.user_id, NEW.revision, NEW.name, NEW.data, NEW.updated_at, auth.uid())
    ON CONFLICT (character_id, revision) DO NOTHING;
    RETURN NEW;
  END IF;

  IF TG_OP = 'DELETE' OR OLD.data IS DISTINCT FROM NEW.data OR OLD.name IS DISTINCT FROM NEW.name THEN
    INSERT INTO chronus_private.character_revision_history
      (character_id, user_id, revision, character_name, data, row_updated_at, changed_by)
    VALUES
      (OLD.id, OLD.user_id, OLD.revision, OLD.name, OLD.data, OLD.updated_at, auth.uid())
    ON CONFLICT (character_id, revision) DO NOTHING;

    -- Bound storage growth while retaining the latest 100 revisions per sheet.
    DELETE FROM chronus_private.character_revision_history h
    WHERE h.character_id = OLD.id
      AND h.id NOT IN (
        SELECT keep.id
        FROM chronus_private.character_revision_history keep
        WHERE keep.character_id = OLD.id
        ORDER BY keep.captured_at DESC, keep.id DESC
        LIMIT 100
      );
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION chronus_private.capture_character_revision()
  FROM PUBLIC, anon, authenticated, service_role;

DROP TRIGGER IF EXISTS characters_capture_revision_history ON public.characters;
CREATE TRIGGER characters_capture_revision_history
  AFTER INSERT OR UPDATE OR DELETE ON public.characters
  FOR EACH ROW
  EXECUTE FUNCTION chronus_private.capture_character_revision();

COMMENT ON TABLE chronus_private.character_revision_history IS
  'Private recovery journal containing up to 100 previous JSONB versions per CHRONUS character.';

COMMIT;
