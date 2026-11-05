-- Update conversation titles based on first user message
-- This will update all conversations that still have "New Chat" as their title

UPDATE conversations c
SET title = (
  SELECT CASE
    WHEN LENGTH(m.content) > 50 THEN SUBSTRING(m.content, 1, 50) || '...'
    ELSE m.content
  END
  FROM messages m
  WHERE m.conversation_id = c.id
    AND m.role = 'user'
    AND m.created_at = (
      SELECT MIN(created_at)
      FROM messages m2
      WHERE m2.conversation_id = c.id
        AND m2.role = 'user'
    )
  LIMIT 1
)
WHERE c.title = 'New Chat'
  AND EXISTS (
    SELECT 1 FROM messages m
    WHERE m.conversation_id = c.id
      AND m.role = 'user'
  );
