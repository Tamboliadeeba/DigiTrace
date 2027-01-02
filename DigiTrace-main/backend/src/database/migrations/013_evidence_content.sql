DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM evidence WHERE content IS NOT NULL) THEN
    RAISE EXCEPTION 'Not rolled back: evidence files are stored in the database.';
  END IF;
END $$;
ALTER TABLE evidence DROP COLUMN content;
