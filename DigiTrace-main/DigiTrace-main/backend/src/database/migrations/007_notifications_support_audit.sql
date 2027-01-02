CREATE TABLE notifications (
  id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  notification_id TEXT GENERATED ALWAYS AS (public_id('NTF', id)) STORED UNIQUE,
  user_id         BIGINT REFERENCES users(id) ON DELETE RESTRICT,
  investigator_id BIGINT REFERENCES investigators(id) ON DELETE RESTRICT,
  title           VARCHAR(200),
  message         TEXT NOT NULL,
  type            VARCHAR(50) NOT NULL DEFAULT 'GENERAL',
  severity        TEXT NOT NULL DEFAULT 'INFO' CHECK (severity IN ('HIGH', 'MEDIUM', 'INFO')),
  is_read         BOOLEAN NOT NULL DEFAULT false,
  complaint_id    BIGINT REFERENCES complaints(id) ON DELETE RESTRICT,
  case_id         BIGINT REFERENCES cases(id) ON DELETE RESTRICT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  read_at         TIMESTAMPTZ,
  CHECK (num_nonnulls(user_id, investigator_id) = 1),
  CHECK (is_read = (read_at IS NOT NULL)),
  CHECK (case_id IS NULL OR investigator_id IS NOT NULL),
  -- A user can only be notified about their own complaint.
  FOREIGN KEY (complaint_id, user_id) REFERENCES complaints (id, user_id) ON DELETE RESTRICT
);
CREATE INDEX notifications_user_idx ON notifications (user_id, created_at DESC);
CREATE INDEX notifications_investigator_idx ON notifications (investigator_id, created_at DESC);

CREATE TABLE support_requests (
  id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ticket_id       TEXT GENERATED ALWAYS AS (public_id('SUP', id)) STORED UNIQUE,
  user_id         BIGINT REFERENCES users(id) ON DELETE RESTRICT,
  investigator_id BIGINT REFERENCES investigators(id) ON DELETE RESTRICT,
  subject         VARCHAR(200) NOT NULL CHECK (btrim(subject) <> ''),
  category        TEXT CHECK (category IN ('Complaint', 'Evidence', 'Account', 'Other')),
  complaint_id    BIGINT REFERENCES complaints(id) ON DELETE RESTRICT,
  message         TEXT NOT NULL CHECK (btrim(message) <> ''),
  status          TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'IN_PROGRESS', 'CLOSED')),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (num_nonnulls(user_id, investigator_id) = 1),
  FOREIGN KEY (complaint_id, user_id) REFERENCES complaints (id, user_id) ON DELETE RESTRICT
);
CREATE INDEX support_user_idx ON support_requests (user_id, created_at DESC);
CREATE INDEX support_investigator_idx ON support_requests (investigator_id, created_at DESC);

-- Both actor columns empty means the system did it.
CREATE TABLE audit_logs (
  id                    BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_user_id         BIGINT REFERENCES users(id) ON DELETE RESTRICT,
  actor_investigator_id BIGINT REFERENCES investigators(id) ON DELETE RESTRICT,
  action                VARCHAR(80) NOT NULL,
  entity_type           VARCHAR(50) NOT NULL,
  entity_id             VARCHAR(50),
  details               JSONB NOT NULL DEFAULT '{}',
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (num_nonnulls(actor_user_id, actor_investigator_id) <= 1)
);
CREATE INDEX audit_entity_idx ON audit_logs (entity_type, entity_id, created_at DESC);
CREATE INDEX audit_created_idx ON audit_logs (created_at DESC);

CREATE TRIGGER touch BEFORE UPDATE ON support_requests FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER append_only BEFORE UPDATE OR DELETE ON audit_logs FOR EACH ROW EXECUTE FUNCTION reject_change();
