-- Never edit this file after it has been applied. Add 002_*.sql for changes.
CREATE TABLE users (
  id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  -- USR001, USR002 ... (keeps growing past 999)
  user_id       TEXT GENERATED ALWAYS AS ('USR' || lpad(id::text, greatest(3, length(id::text)), '0')) STORED UNIQUE,
  name          VARCHAR(100) NOT NULL,
  email         VARCHAR(254) NOT NULL UNIQUE CHECK (email = lower(email)),
  password_hash TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE investigators (
  id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  investigator_id VARCHAR(32) NOT NULL UNIQUE CHECK (investigator_id = upper(investigator_id)),
  name            VARCHAR(100) NOT NULL,
  password_hash   TEXT NOT NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
