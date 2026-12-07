-- CHRONUS: address confirmed low-risk database linter findings.
BEGIN;

-- Cover the two foreign keys reported without indexes by the Supabase advisor.
CREATE INDEX IF NOT EXISTS chronus_live_music_updated_by_idx
  ON public.chronus_live_music (updated_by);

CREATE INDEX IF NOT EXISTS chronus_live_session_members_created_by_idx
  ON public.chronus_live_session_members (created_by);

-- Split anonymous and authenticated SELECT rules so authenticated live
-- members get the extra predicate without overlapping permissive policies.
-- can_access_live_session() remains callable only by authenticated.
DROP POLICY IF EXISTS campaign_sessions_live_member_select
  ON public.campaign_sessions;

DROP POLICY IF EXISTS campaign_sessions_select_policy
  ON public.campaign_sessions;

CREATE POLICY campaign_sessions_select_anon
  ON public.campaign_sessions
  FOR SELECT
  TO anon
  USING (
    published = true
    AND (published_at IS NULL OR published_at <= now())
    AND visibility = 'public'
  );

CREATE POLICY campaign_sessions_select_authenticated
  ON public.campaign_sessions
  FOR SELECT
  TO authenticated
  USING (
    chronus_private.can_access_live_session(id)
    OR chronus_private.is_chronus_narrator()
    OR (
      published = true
      AND (published_at IS NULL OR published_at <= now())
      AND (
        visibility = 'public'
        OR (
          visibility = 'players'
          AND chronus_private.is_chronus_player_or_narrator()
        )
      )
    )
  );
-- Enforce one private character sheet per authenticated account.
-- The dedicated follow-up migration records this change in production;
-- this idempotent copy also keeps the repository's isolated baseline in sync.
ALTER TABLE public.characters
  ALTER COLUMN user_id SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS characters_one_per_user_uidx
  ON public.characters (user_id);

COMMIT;
