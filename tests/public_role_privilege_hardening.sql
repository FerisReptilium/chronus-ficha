-- CHRONUS integration assertions for exposed-schema least privilege.
DO $test$
DECLARE
  r record;
BEGIN
  IF has_table_privilege('anon', 'public.characters', 'INSERT')
     OR has_table_privilege('anon', 'public.characters', 'UPDATE')
     OR has_table_privilege('anon', 'public.characters', 'DELETE')
     OR has_table_privilege('anon', 'public.characters', 'TRUNCATE') THEN
    RAISE EXCEPTION 'anon must not write or truncate character sheets';
  END IF;

  IF has_table_privilege('authenticated', 'public.characters', 'TRUNCATE')
     OR has_table_privilege('authenticated', 'public.characters', 'REFERENCES')
     OR has_table_privilege('authenticated', 'public.characters', 'TRIGGER') THEN
    RAISE EXCEPTION 'authenticated clients must not have administrative table privileges';
  END IF;

  IF NOT has_table_privilege('authenticated', 'public.characters', 'UPDATE') THEN
    RAISE EXCEPTION 'authenticated role must retain character UPDATE; RLS is the row-level boundary';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'characters'
  ) THEN
    RAISE EXCEPTION 'characters must remain in supabase_realtime for player live sync';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.characters c
    WHERE NOT EXISTS (
      SELECT 1
      FROM chronus_private.character_revision_history h
      WHERE h.character_id = c.id
    )
  ) THEN
    RAISE EXCEPTION 'every character must have a recovery journal baseline';
  END IF;

  IF NOT has_table_privilege('anon', 'public.chronicle_chapters', 'SELECT') THEN
    RAISE EXCEPTION 'anonymous public content reads must remain available';
  END IF;

  FOR r IN
    SELECT schemaname, tablename
    FROM pg_tables
    WHERE schemaname = 'public'
  LOOP
    IF has_table_privilege('anon', format('%I.%I', r.schemaname, r.tablename), 'INSERT')
       OR has_table_privilege('anon', format('%I.%I', r.schemaname, r.tablename), 'UPDATE')
       OR has_table_privilege('anon', format('%I.%I', r.schemaname, r.tablename), 'DELETE')
       OR has_table_privilege('anon', format('%I.%I', r.schemaname, r.tablename), 'TRUNCATE')
       OR has_table_privilege('anon', format('%I.%I', r.schemaname, r.tablename), 'REFERENCES')
       OR has_table_privilege('anon', format('%I.%I', r.schemaname, r.tablename), 'TRIGGER') THEN
      RAISE EXCEPTION 'anonymous write/admin privilege remains on %.%', r.schemaname, r.tablename;
    END IF;
    IF has_table_privilege('authenticated', format('%I.%I', r.schemaname, r.tablename), 'TRUNCATE')
       OR has_table_privilege('authenticated', format('%I.%I', r.schemaname, r.tablename), 'REFERENCES')
       OR has_table_privilege('authenticated', format('%I.%I', r.schemaname, r.tablename), 'TRIGGER') THEN
      RAISE EXCEPTION 'authenticated administrative privilege remains on %.%', r.schemaname, r.tablename;
    END IF;
  END LOOP;

  IF (SELECT count(*) FROM pg_policies
      WHERE schemaname = 'public'
        AND tablename = 'campaign_sessions'
        AND cmd = 'SELECT') <> 2
     OR NOT EXISTS (
       SELECT 1 FROM pg_policies
       WHERE schemaname = 'public' AND tablename = 'campaign_sessions'
         AND policyname = 'campaign_sessions_select_anon' AND roles = '{anon}'
     )
     OR NOT EXISTS (
       SELECT 1 FROM pg_policies
       WHERE schemaname = 'public' AND tablename = 'campaign_sessions'
         AND policyname = 'campaign_sessions_select_authenticated' AND roles = '{authenticated}'
     ) THEN
    RAISE EXCEPTION 'campaign_sessions SELECT policies must be split by role with no overlap';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes
    WHERE schemaname = 'public'
      AND indexname = 'chronus_live_music_updated_by_idx'
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_indexes
    WHERE schemaname = 'public'
      AND indexname = 'chronus_live_session_members_created_by_idx'
  ) THEN
    RAISE EXCEPTION 'reported foreign-key indexes are missing';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_default_acl d
    CROSS JOIN LATERAL aclexplode(d.defaclacl) a
    WHERE d.defaclnamespace = 'public'::regnamespace
      AND d.defaclrole = 'postgres'::regrole
      AND a.grantee IN (0::oid, 'anon'::regrole::oid, 'authenticated'::regrole::oid)
      AND (
        (d.defaclobjtype = 'r' AND a.privilege_type IN ('SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER'))
        OR (d.defaclobjtype = 'f' AND a.privilege_type = 'EXECUTE')
        OR (d.defaclobjtype = 'S' AND a.privilege_type IN ('USAGE','SELECT','UPDATE'))
      )
  ) THEN
    RAISE EXCEPTION 'broad client default privileges remain for future public objects';
  END IF;
END;
$test$;

SELECT 'CHRONUS public role privilege hardening checks passed' AS result;
