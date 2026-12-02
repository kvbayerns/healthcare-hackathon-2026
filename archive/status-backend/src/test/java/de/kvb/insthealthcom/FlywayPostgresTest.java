package de.kvb.insthealthcom;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.UUID;

import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.FlywayException;
import org.flywaydb.core.api.configuration.FluentConfiguration;
import org.flywaydb.core.api.output.ValidateResult;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

@Testcontainers(disabledWithoutDocker = true)
class FlywayPostgresTest {
    @Container
    static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:17-alpine");

    private String schema;

    @BeforeEach
    void createIsolatedSchema() throws SQLException {
        schema = "flyway_test_" + UUID.randomUUID().toString().replace("-", "");
        try (Connection connection = connect(); Statement statement = connection.createStatement()) {
            statement.execute("CREATE SCHEMA " + schema);
        }
    }

    @AfterEach
    void dropIsolatedSchema() throws SQLException {
        if (schema != null) {
            try (Connection connection = connect(); Statement statement = connection.createStatement()) {
                statement.execute("DROP SCHEMA IF EXISTS " + schema + " CASCADE");
            }
        }
    }

    @Test
    void cleanProvisioningCreatesProductionReferenceDataWithoutDemoRecords() throws SQLException {
        Flyway flyway = flyway(null);
        assertEquals(2, flyway.migrate().migrationsExecuted);
        assertEquals("2", flyway.info().current().getVersion().getVersion());
        assertEquals(2, flyway.info().applied().length);
        flyway.validate();

        assertEquals("7", query("SELECT jsonb_array_length(data::jsonb->'regions') FROM dashboard_metadata WHERE id = 1"));
        assertEquals("96", query("SELECT jsonb_array_length(data::jsonb->'cells') FROM dashboard_metadata WHERE id = 1"));
        assertEquals("map", query("SELECT data::jsonb->>'mode' FROM dashboard_state WHERE id = 1"));
        assertEquals("0", query("SELECT count(*) FROM dashboard_office"));
        assertEquals("0", query("SELECT count(*) FROM dashboard_doctor"));
        assertEquals("0", query("SELECT count(*) FROM practice_account"));
        assertEquals("0", query("SELECT count(*) FROM disruption"));
        assertEquals("0", query("SELECT count(*) FROM kvb_message"));
        assertEquals("1", query("SELECT nextval('practice_account_seq')"));
        assertEquals("51", query("SELECT nextval('practice_account_seq')"));
    }

    @Test
    void upgradingV1AndMigratingAgainPreservesOperationalAndDashboardChanges() throws SQLException {
        Flyway v1 = flyway("1");
        assertEquals(1, v1.migrate().migrationsExecuted);
        assertEquals("1", v1.info().current().getVersion().getVersion());
        assertEquals("0", query("SELECT count(*) FROM dashboard_metadata"));

        execute("INSERT INTO practice_account (id, username, practicename, passwordhash, blocked, createdat) "
                + "VALUES (10, 'practice', 'Praxis Regen', 'hash', false, '2026-01-02T03:04:05Z')");
        execute("INSERT INTO disruption (id, practicename, kind, note, reportedat) "
                + "VALUES (20, 'Praxis Regen', 'POWER', 'No electricity', '2026-01-02T03:05:00Z')");
        execute("INSERT INTO kvb_message (id, type, title, body, audienceall, sentat) "
                + "VALUES (30, 'INFO', 'Advice', 'Stay safe', true, '2026-01-02T03:06:00Z')");
        execute("INSERT INTO message_answer (id, messageid, practicename, answer, answeredat) "
                + "VALUES (40, 30, 'Praxis Regen', 'Yes', '2026-01-02T03:07:00Z')");

        Flyway latest = flyway(null);
        assertEquals(1, latest.migrate().migrationsExecuted);
        assertEquals("2", latest.info().current().getVersion().getVersion());
        assertEquals("7", query("SELECT jsonb_array_length(data::jsonb->'regions') FROM dashboard_metadata WHERE id = 1"));
        assertOperationalRecordsPreserved();

        execute("UPDATE dashboard_state SET data = '{\"mode\":\"list\",\"reports\":[\"saved\"]}' WHERE id = 1");
        assertEquals(0, latest.migrate().migrationsExecuted);
        assertEquals(2, latest.info().applied().length);
        assertEquals("list", query("SELECT data::jsonb->>'mode' FROM dashboard_state WHERE id = 1"));
        assertEquals("saved", query("SELECT data::jsonb->'reports'->>0 FROM dashboard_state WHERE id = 1"));
        assertOperationalRecordsPreserved();
    }

    @Test
    void nonemptyUnversionedSchemaIsRefusedWithoutLosingExistingData() throws SQLException {
        execute("CREATE TABLE existing_data (value text NOT NULL)");
        execute("INSERT INTO existing_data VALUES ('keep me')");

        FlywayException error = assertThrows(FlywayException.class, () -> flyway(null).migrate());
        assertTrue(error.getMessage().contains("non-empty schema"), error.getMessage());
        assertEquals("keep me", query("SELECT value FROM existing_data"));
        assertEquals("0", query("SELECT count(*) FROM information_schema.tables WHERE table_schema = current_schema() "
                + "AND table_name IN ('flyway_schema_history', 'practice_account', 'dashboard_metadata')"));
    }

    @Test
    void validationRejectsChecksumMismatchForEachAppliedVersion() throws SQLException {
        Flyway flyway = flyway(null);
        assertEquals(2, flyway.migrate().migrationsExecuted);
        flyway.validate();
        execute("INSERT INTO kvb_note (id, practicename, text, sentat, readbykvb) "
                + "VALUES (1, 'Praxis Regen', 'Existing note', '2026-01-02T03:04:05Z', false)");

        for (String version : new String[] {"1", "2"}) {
            String originalChecksum = query("SELECT checksum FROM flyway_schema_history WHERE version = '" + version + "'");
            execute("UPDATE flyway_schema_history SET checksum = CASE WHEN checksum = 0 THEN 1 ELSE 0 END "
                    + "WHERE version = '" + version + "'");
            ValidateResult result = flyway.validateWithResult();
            assertFalse(result.validationSuccessful);
            assertTrue(result.invalidMigrations.stream().anyMatch(migration ->
                    version.equals(migration.version) && migration.errorDetails.errorMessage.contains("checksum mismatch")),
                    result.getAllErrorMessages());
            assertThrows(FlywayException.class, flyway::migrate);
            assertEquals("Existing note", query("SELECT text FROM kvb_note WHERE id = 1"));
            execute("UPDATE flyway_schema_history SET checksum = " + originalChecksum + " WHERE version = '" + version + "'");
            flyway.validate();
        }
    }

    private void assertOperationalRecordsPreserved() throws SQLException {
        assertEquals("practice|Praxis Regen|hash|false", query("SELECT username || '|' || practicename || '|' || "
                + "passwordhash || '|' || blocked::text FROM practice_account WHERE id = 10"));
        assertEquals("Praxis Regen|POWER|No electricity", query("SELECT practicename || '|' || kind || '|' || note "
                + "FROM disruption WHERE id = 20"));
        assertEquals("INFO|Advice|Stay safe|true", query("SELECT type || '|' || title || '|' || body || '|' || "
                + "audienceall::text FROM kvb_message WHERE id = 30"));
        assertEquals("30|Praxis Regen|Yes", query("SELECT messageid::text || '|' || practicename || '|' || answer "
                + "FROM message_answer WHERE id = 40"));
    }

    private Flyway flyway(String target) {
        FluentConfiguration configuration = Flyway.configure()
                .dataSource(POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword())
                .locations("classpath:db/migration")
                .schemas(schema)
                .defaultSchema(schema)
                .baselineOnMigrate(false)
                .cleanDisabled(true);
        if (target != null) {
            configuration.target(target);
        }
        return configuration.load();
    }

    private Connection connect() throws SQLException {
        return DriverManager.getConnection(POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword());
    }

    private void execute(String sql) throws SQLException {
        try (Connection connection = connect(); Statement statement = connection.createStatement()) {
            statement.execute("SET search_path TO " + schema);
            statement.execute(sql);
        }
    }

    private String query(String sql) throws SQLException {
        try (Connection connection = connect(); Statement statement = connection.createStatement()) {
            statement.execute("SET search_path TO " + schema);
            try (ResultSet result = statement.executeQuery(sql)) {
                assertTrue(result.next(), "Expected a row for: " + sql);
                String value = result.getString(1);
                assertFalse(result.next(), "Expected only one row for: " + sql);
                return value;
            }
        }
    }
}
