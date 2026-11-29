-- CHRONUS v1.7 — Classificação sobrenatural dos NPCs.
-- Campo explícito e extensível; valores desconhecidos existentes permanecem sem classificação.
ALTER TABLE public.npcs
  ADD COLUMN IF NOT EXISTS nature_type TEXT NOT NULL DEFAULT 'unknown';

COMMENT ON COLUMN public.npcs.nature_type IS
  'Natureza sobrenatural ou condição ontológica do NPC; valores controlados pela aplicação, com fallback unknown/other.';

CREATE INDEX IF NOT EXISTS idx_npcs_nature_type
  ON public.npcs (nature_type);

ALTER TABLE public.npcs
  ADD COLUMN IF NOT EXISTS nature_detail TEXT;

COMMENT ON COLUMN public.npcs.nature_detail IS
  'Nome livre da natureza sobrenatural quando o NPC não pertence a uma categoria predefinida.';
