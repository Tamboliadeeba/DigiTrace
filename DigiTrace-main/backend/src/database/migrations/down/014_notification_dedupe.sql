DROP INDEX IF EXISTS notifications_dedupe;
ALTER TABLE notifications DROP COLUMN dedupe_key, DROP COLUMN occurrences, DROP COLUMN last_occurred_at, DROP COLUMN hidden;
