-- Synthetic seed data for dev/test (H2)
INSERT INTO practice_status (id, practiceName, status, message, updatedAt) VALUES (nextval('practice_status_seq'), 'Praxis Musterstadt Nord (synthetic)', 'OPERATIONAL', 'Regular emergency readiness active', CURRENT_TIMESTAMP);
INSERT INTO practice_status (id, practiceName, status, message, updatedAt) VALUES (nextval('practice_status_seq'), 'Gemeinschaftspraxis Isartal (synthetic)', 'LIMITED', 'Power backup running, reduced appointments', CURRENT_TIMESTAMP);
