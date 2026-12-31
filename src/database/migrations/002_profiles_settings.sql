-- Shared helpers used by later migrations.
CREATE FUNCTION public_id(prefix TEXT, id BIGINT) RETURNS TEXT LANGUAGE sql IMMUTABLE AS
$$ SELECT prefix || lpad(id::text, greatest(3, length(id::text)), '0') $$;

CREATE FUNCTION set_updated_at() RETURNS trigger LANGUAGE plpgsql AS
$$ BEGIN NEW.updated_at := now(); RETURN NEW; END $$;

CREATE FUNCTION reject_change() RETURNS trigger LANGUAGE plpgsql AS
$$ BEGIN RAISE EXCEPTION '% is append-only', TG_TABLE_NAME USING ERRCODE = 'restrict_violation'; END $$;

ALTER TABLE users ADD COLUMN status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'DISABLED'));
ALTER TABLE investigators ADD COLUMN status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'DISABLED'));

CREATE TABLE user_profiles (
  user_id    BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  mobile     VARCHAR(20),
  dob        DATE,
  gender     VARCHAR(30),
  city       VARCHAR(100),
  state      VARCHAR(100),
  country    VARCHAR(100),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE investigator_profiles (
  investigator_id BIGINT PRIMARY KEY REFERENCES investigators(id) ON DELETE CASCADE,
  email       VARCHAR(254) UNIQUE CHECK (email = lower(email)),
  mobile      VARCHAR(20),
  department  VARCHAR(100),
  designation VARCHAR(100),
  location    VARCHAR(100),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE user_settings (
  user_id     BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  time_zone   TEXT NOT NULL DEFAULT 'India Standard Time',
  date_format TEXT NOT NULL DEFAULT 'DD MMM YYYY',
  language    TEXT NOT NULL DEFAULT 'English',
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE investigator_settings (
  investigator_id BIGINT PRIMARY KEY REFERENCES investigators(id) ON DELETE CASCADE,
  time_zone   TEXT NOT NULL DEFAULT 'India Standard Time',
  date_format TEXT NOT NULL DEFAULT 'DD MMM YYYY',
  language    TEXT NOT NULL DEFAULT 'English',
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- One row per owner and category, so new switches need no schema change.
CREATE TABLE notification_preferences (
  id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id         BIGINT REFERENCES users(id) ON DELETE CASCADE,
  investigator_id BIGINT REFERENCES investigators(id) ON DELETE CASCADE,
  category        TEXT NOT NULL CHECK (category IN ('highRisk', 'suspicious', 'assignments', 'updates', 'reports', 'system')),
  enabled         BOOLEAN NOT NULL DEFAULT true,
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (num_nonnulls(user_id, investigator_id) = 1),
  UNIQUE (user_id, category),
  UNIQUE (investigator_id, category)
);

DO $$ DECLARE t TEXT; BEGIN
  FOREACH t IN ARRAY ARRAY['users', 'investigators', 'user_profiles', 'investigator_profiles', 'user_settings', 'investigator_settings', 'notification_preferences'] LOOP
    EXECUTE format('CREATE TRIGGER touch BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION set_updated_at()', t);
  END LOOP;
END $$;
