DROP TABLE notification_preferences, investigator_settings, user_settings, investigator_profiles, user_profiles;
DROP TRIGGER touch ON users;
DROP TRIGGER touch ON investigators;
ALTER TABLE users DROP COLUMN status;
ALTER TABLE investigators DROP COLUMN status;
DROP FUNCTION reject_change();
DROP FUNCTION set_updated_at();
DROP FUNCTION public_id(TEXT, BIGINT);
