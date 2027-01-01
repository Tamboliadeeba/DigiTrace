-- A copy of each evidence file is kept in the database, so it survives a server
-- restart or redeploy that wipes the disk.
ALTER TABLE evidence ADD COLUMN content BYTEA;
