-- CHRONUS LIVE v1.4.1 — trilha ambiente compartilhada por sessão.
BEGIN;

CREATE TABLE IF NOT EXISTS public.chronus_live_music (
  session_id UUID PRIMARY KEY REFERENCES public.campaign_sessions(id) ON DELETE CASCADE,
  video_id TEXT,
  playback_state TEXT NOT NULL DEFAULT 'stopped'
    CHECK (playback_state IN ('stopped', 'playing', 'paused')),
  position_seconds NUMERIC(12,3) NOT NULL DEFAULT 0
    CHECK (position_seconds >= 0),
  started_at TIMESTAMPTZ,
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chronus_live_music_video_id_valid
    CHECK (video_id IS NULL OR video_id ~ '^[A-Za-z0-9_-]{11}$'),
  CONSTRAINT chronus_live_music_state_consistent
    CHECK (playback_state = 'stopped' OR video_id IS NOT NULL)
);

ALTER TABLE public.chronus_live_music ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.chronus_live_music FROM anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.chronus_live_music TO authenticated, service_role;

DROP POLICY IF EXISTS chronus_live_music_select_members ON public.chronus_live_music;
CREATE POLICY chronus_live_music_select_members
  ON public.chronus_live_music
  FOR SELECT TO authenticated
  USING (chronus_private.can_access_live_session(session_id));

DROP POLICY IF EXISTS chronus_live_music_insert_narrator ON public.chronus_live_music;
CREATE POLICY chronus_live_music_insert_narrator
  ON public.chronus_live_music
  FOR INSERT TO authenticated
  WITH CHECK (
    chronus_private.is_chronus_narrator()
    AND chronus_private.can_access_live_session(session_id)
  );

DROP POLICY IF EXISTS chronus_live_music_update_narrator ON public.chronus_live_music;
CREATE POLICY chronus_live_music_update_narrator
  ON public.chronus_live_music
  FOR UPDATE TO authenticated
  USING (
    chronus_private.is_chronus_narrator()
    AND chronus_private.can_access_live_session(session_id)
  )
  WITH CHECK (
    chronus_private.is_chronus_narrator()
    AND chronus_private.can_access_live_session(session_id)
  );

DROP POLICY IF EXISTS chronus_live_music_delete_narrator ON public.chronus_live_music;
CREATE POLICY chronus_live_music_delete_narrator
  ON public.chronus_live_music
  FOR DELETE TO authenticated
  USING (
    chronus_private.is_chronus_narrator()
    AND chronus_private.can_access_live_session(session_id)
  );

-- Separate Presence permissions from Broadcast permissions. Players may
-- publish their own presence, but only the Narrator may broadcast music control.
DROP POLICY IF EXISTS chronus_live_presence_authenticated_select ON realtime.messages;
CREATE POLICY chronus_live_presence_authenticated_select
ON realtime.messages
FOR SELECT TO authenticated
USING (
  realtime.messages.extension = 'presence'
  AND CASE
    WHEN realtime.topic() ~ '^chronus-live:session:[0-9a-fA-F-]{36}$'
    THEN chronus_private.can_access_live_session(
      substring(realtime.topic() FROM '^chronus-live:session:([0-9a-fA-F-]{36})$')::UUID
    )
    ELSE false
  END
);

DROP POLICY IF EXISTS chronus_live_presence_authenticated_insert ON realtime.messages;
CREATE POLICY chronus_live_presence_authenticated_insert
ON realtime.messages
FOR INSERT TO authenticated
WITH CHECK (
  realtime.messages.extension = 'presence'
  AND CASE
    WHEN realtime.topic() ~ '^chronus-live:session:[0-9a-fA-F-]{36}$'
    THEN chronus_private.can_access_live_session(
      substring(realtime.topic() FROM '^chronus-live:session:([0-9a-fA-F-]{36})$')::UUID
    )
    ELSE false
  END
);

DROP POLICY IF EXISTS chronus_live_music_broadcast_select ON realtime.messages;
CREATE POLICY chronus_live_music_broadcast_select
ON realtime.messages
FOR SELECT TO authenticated
USING (
  realtime.messages.extension = 'broadcast'
  AND CASE
    WHEN realtime.topic() ~ '^chronus-live:session:[0-9a-fA-F-]{36}$'
    THEN chronus_private.can_access_live_session(
      substring(realtime.topic() FROM '^chronus-live:session:([0-9a-fA-F-]{36})$')::UUID
    )
    ELSE false
  END
);

DROP POLICY IF EXISTS chronus_live_music_broadcast_insert_narrator ON realtime.messages;
CREATE POLICY chronus_live_music_broadcast_insert_narrator
ON realtime.messages
FOR INSERT TO authenticated
WITH CHECK (
  realtime.messages.extension = 'broadcast'
  AND chronus_private.is_chronus_narrator()
  AND CASE
    WHEN realtime.topic() ~ '^chronus-live:session:[0-9a-fA-F-]{36}$'
    THEN chronus_private.can_access_live_session(
      substring(realtime.topic() FROM '^chronus-live:session:([0-9a-fA-F-]{36})$')::UUID
    )
    ELSE false
  END
);

COMMENT ON TABLE public.chronus_live_music IS
  'Current YouTube ambient track and playback position for each authorized CHRONUS LIVE session.';
COMMENT ON POLICY chronus_live_music_broadcast_insert_narrator ON realtime.messages IS
  'Only the authenticated Narrator may broadcast shared music controls to an authorized session.';

COMMIT;