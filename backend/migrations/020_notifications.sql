BEGIN;
CREATE SEQUENCE IF NOT EXISTS notification_seq;
CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY DEFAULT 'NTF' || lpad(nextval('notification_seq')::text, 8, '0'),
  recipient_id TEXT, message TEXT NOT NULL, read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now());
-- Extends an existing table. Old rows are kept.
ALTER TABLE notifications
  ADD COLUMN IF NOT EXISTS recipient_role TEXT CHECK (recipient_role IN ('user','investigator')),
  ADD COLUMN IF NOT EXISTS title TEXT,
  ADD COLUMN IF NOT EXISTS category TEXT,
  ADD COLUMN IF NOT EXISTS priority TEXT CHECK (priority IN ('LOW','MEDIUM','HIGH','CRITICAL')),
  ADD COLUMN IF NOT EXISTS resource_type TEXT,
  ADD COLUMN IF NOT EXISTS resource_id TEXT,
  ADD COLUMN IF NOT EXISTS read_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS delivery_status TEXT NOT NULL DEFAULT 'PENDING'
    CHECK (delivery_status IN ('PENDING','PROCESSING','DELIVERED','FAILED')),
  ADD COLUMN IF NOT EXISTS attempts INT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_attempt_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS event_key TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS notifications_once ON notifications (event_key, recipient_role, recipient_id);
CREATE INDEX IF NOT EXISTS notifications_owner ON notifications (recipient_role, recipient_id, created_at DESC);
CREATE INDEX IF NOT EXISTS notifications_unread ON notifications (recipient_role, recipient_id) WHERE NOT read;
CREATE TABLE IF NOT EXISTS notification_events (
  event_key TEXT PRIMARY KEY, payload JSONB NOT NULL, attempts INT NOT NULL DEFAULT 0,
  next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT now(), processed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS notification_preferences (
  recipient_role TEXT NOT NULL, recipient_id TEXT NOT NULL, category TEXT NOT NULL, enabled BOOLEAN NOT NULL,
  PRIMARY KEY (recipient_role, recipient_id, category));
COMMIT;
