
-- Add persistent conversation mode.
-- Existing conversations automatically receive 'chat'.

ALTER TABLE public.conversations
ADD COLUMN IF NOT EXISTS mode TEXT NOT NULL DEFAULT 'chat';

-- Allow only supported conversation modes.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'conversations_mode_check'
      AND conrelid = 'public.conversations'::regclass
  ) THEN
    ALTER TABLE public.conversations
    ADD CONSTRAINT conversations_mode_check
    CHECK (mode IN ('chat', 'reasoning', 'deep-research'));
  END IF;
END
$$;
