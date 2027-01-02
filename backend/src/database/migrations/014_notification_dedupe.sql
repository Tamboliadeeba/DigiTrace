-- Repeats of one event update a single notification. Old rows are kept, only hidden.
ALTER TABLE notifications
  ADD COLUMN dedupe_key TEXT,
  ADD COLUMN occurrences INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN last_occurred_at TIMESTAMPTZ,
  ADD COLUMN hidden BOOLEAN NOT NULL DEFAULT false;

WITH groups AS (
  SELECT max(id) AS keep, count(*) AS n, max(created_at) AS last, array_agg(id) AS ids,
         title || ':' || message AS key
  FROM notifications WHERE investigator_id IS NOT NULL AND type = 'DATASET_ANALYSIS'
  GROUP BY investigator_id, title, message
)
UPDATE notifications n SET
  hidden = n.id <> g.keep,
  dedupe_key = CASE WHEN n.id = g.keep THEN g.key END,
  occurrences = CASE WHEN n.id = g.keep THEN g.n ELSE 1 END,
  last_occurred_at = CASE WHEN n.id = g.keep THEN g.last END
FROM groups g WHERE n.id = ANY (g.ids);

CREATE UNIQUE INDEX notifications_dedupe ON notifications (investigator_id, dedupe_key);
