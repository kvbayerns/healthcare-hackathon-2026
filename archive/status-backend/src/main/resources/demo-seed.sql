-- Explicit local demo only. Run with psql after V1/V2 have migrated an empty database.
-- The transaction and table locks make the precondition and all imports atomic.
\set ON_ERROR_STOP on
BEGIN;
LOCK TABLE dashboard_metadata, dashboard_state, dashboard_office, dashboard_doctor, practice_account, device_token, disruption, kvb_message, kvb_message_option, kvb_message_recipient, message_answer, kvb_note, offline_period, practice_status, myentity IN ACCESS EXCLUSIVE MODE;
DO $demo$
BEGIN
    IF (SELECT count(*) FROM dashboard_metadata) <> 1
        OR NOT EXISTS (SELECT 1 FROM dashboard_metadata WHERE id = 1 AND md5(data) = '23f18c4a935035d110e29ae4dfc7b3bb')
        OR (SELECT count(*) FROM dashboard_state) <> 1
        OR NOT EXISTS (SELECT 1 FROM dashboard_state WHERE id = 1 AND md5(data) = '5970fcdefab1670052e5a175ab995568' AND data = initial_data)
        OR EXISTS (SELECT 1 FROM dashboard_office)
        OR EXISTS (SELECT 1 FROM dashboard_doctor)
        OR EXISTS (SELECT 1 FROM practice_account)
        OR EXISTS (SELECT 1 FROM device_token)
        OR EXISTS (SELECT 1 FROM disruption)
        OR EXISTS (SELECT 1 FROM kvb_message)
        OR EXISTS (SELECT 1 FROM kvb_message_option)
        OR EXISTS (SELECT 1 FROM kvb_message_recipient)
        OR EXISTS (SELECT 1 FROM message_answer)
        OR EXISTS (SELECT 1 FROM kvb_note)
        OR EXISTS (SELECT 1 FROM offline_period)
        OR EXISTS (SELECT 1 FROM practice_status)
        OR EXISTS (SELECT 1 FROM myentity) THEN
        RAISE EXCEPTION 'Demo seed requires the untouched empty V2 database; no rows were changed';
    END IF;
END $demo$;
DELETE FROM dashboard_metadata WHERE id = 1;
DELETE FROM dashboard_state WHERE id = 1;
\ir dashboard-seed.sql
\ir import.sql
COMMIT;
