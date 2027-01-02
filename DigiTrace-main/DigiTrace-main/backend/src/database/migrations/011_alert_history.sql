-- Alert history is append-only.
CREATE TRIGGER append_only BEFORE UPDATE OR DELETE ON alert_history FOR EACH ROW EXECUTE FUNCTION reject_change();
-- Alerts use four severities.
UPDATE alerts SET severity = 'LOW' WHERE severity = 'INFO';
