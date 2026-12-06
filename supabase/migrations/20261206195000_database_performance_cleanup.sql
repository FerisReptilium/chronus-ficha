-- CHRONUS: address confirmed low-risk database linter findings.
BEGIN;

-- Cover the two foreign keys reported without indexes by the Supabase advisor.
CREATE INDEX IF NOT EXISTS chronus_live_music_updated_by_idx
  ON public.chronus_live_music (updated_by);

CREATE INDEX IF NOT EXISTS chronus_live_session_members_created_by_idx
  ON public.chronus_live_session_members (created_by);

-- Consolidate overlapping SELECT policies without changing effective access.
-- can_access_live_session() explicitly returns false for anonymous requests.
DROP POLICY IF EXISTS campaign_sessions_live_member_select
  ON public.campaign_sessions;

DROP POLICY IF EXISTS campaign_sessions_select_policy
  ON public.campaign_sessions;

CREATE POLICY campaign_sessions_select_policy
  ON public.campaign_sessions
  FOR SELECT
  TO public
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

COMMIT;
