-- CHRONUS: least-privilege hardening for the exposed public schema.
-- Keep anonymous public reads, but never grant anonymous writes or table-level
-- administrative privileges. Authenticated CRUD remains governed by RLS.
BEGIN;

REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER
  ON ALL TABLES IN SCHEMA public
  FROM PUBLIC, anon;

REVOKE TRUNCATE, REFERENCES, TRIGGER
  ON ALL TABLES IN SCHEMA public
  FROM authenticated;

-- All current public application tables are owned by postgres. Prevent future
-- postgres-owned application objects from inheriting broad client privileges.
-- New objects must receive explicit, reviewed grants in their migration.
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL ON TABLES FROM PUBLIC, anon, authenticated;

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC, anon, authenticated;

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL ON SEQUENCES FROM PUBLIC, anon, authenticated;

COMMENT ON SCHEMA public IS
  'CHRONUS exposed API schema. Client access is granted explicitly and constrained by RLS; anonymous roles are read-only.';

COMMIT;
