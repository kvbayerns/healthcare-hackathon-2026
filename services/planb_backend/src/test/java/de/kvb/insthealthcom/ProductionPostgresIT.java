package de.kvb.insthealthcom;

import java.io.IOException;
import java.net.ProxySelector;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.DriverManager;
import java.sql.Timestamp;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.concurrent.TimeUnit;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.junit.jupiter.api.Test;
import org.testcontainers.postgresql.PostgreSQLContainer;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** Runs the packaged production application twice against one new PostgreSQL container. */
class ProductionPostgresIT {
    private static final String STAFF_USERNAME = "integration-staff";
    private static final String STAFF_PASSWORD = "integration-staff-password";
    private static final String USERNAME = "restart-practice";
    private static final String PASSWORD = "restart-practice-password";
    private static final String PRACTICE = "Restart Test Practice";
    private static final String STAFF_AUTH = "Basic " + Base64.getEncoder().encodeToString(
            (STAFF_USERNAME + ":" + STAFF_PASSWORD).getBytes(StandardCharsets.UTF_8));
    private static final ObjectMapper JSON = new ObjectMapper();
    private static final HttpClient HTTP = HttpClient.newBuilder()
            .proxy(ProxySelector.of(null)).connectTimeout(Duration.ofSeconds(1)).build();

    @Test
    void productionMigrationsAndPublicRecordsSurviveRestart() throws Exception {
        Path jar = Path.of(System.getProperty("planb.test.jar", "target/planb-backend.jar")).toAbsolutePath();
        assertTrue(Files.isRegularFile(jar), "Missing packaged application: " + jar);

        try (PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:19-alpine")) {
            postgres.start();
            List<Migration> migrations;
            JsonNode savedStatus;
            String token;

            try (Application app = Application.start(jar, postgres)) {
                app.awaitReady();
                app.assertProductionCors();
                migrations = migrationHistory(postgres);
                assertEquals(2, migrations.size());
                assertMigration(migrations.get(0), 1, "1", "V1__initial_schema.sql");
                assertMigration(migrations.get(1), 2, "2", "V2__dashboard_reference_data.sql");

                JsonNode dashboard = app.get("/api/dashboard/data", STAFF_AUTH);
                assertTrue(dashboard.path("regions").isArray());
                assertTrue(dashboard.path("cells").isArray());
                assertEquals(7, dashboard.path("regions").size());
                assertEquals(96, dashboard.path("cells").size());
                assertTrue(dashboard.path("mode").path("demo").isBoolean());
                assertFalse(dashboard.path("mode").path("demo").asBoolean());
                for (String field : List.of("offices", "practiceRecords", "doctors")) {
                    assertTrue(dashboard.path(field).isArray(), field);
                    assertEquals(0, dashboard.path(field).size(), field);
                }
                assertEquals("map", app.get("/api/dashboard/state", STAFF_AUTH).path("mode").asText());
                JsonNode emptyAccounts = app.get("/api/kvb/accounts", STAFF_AUTH);
                JsonNode emptyStatuses = app.get("/api/status", STAFF_AUTH);
                assertTrue(emptyAccounts.isArray());
                assertTrue(emptyStatuses.isArray());
                assertEquals(0, emptyAccounts.size());
                assertEquals(0, emptyStatuses.size());

                JsonNode createdAccount = app.post("/api/kvb/accounts", STAFF_AUTH, """
                        {"username":"restart-practice","practiceName":"Restart Test Practice",
                         "password":"restart-practice-password"}
                        """, 201);
                assertEquals(USERNAME, createdAccount.path("username").asText());
                assertEquals(PRACTICE, createdAccount.path("practiceName").asText());
                assertEquals(PASSWORD, createdAccount.path("password").asText());
                token = login(app);

                JsonNode createdStatus = app.post("/api/status", "Bearer " + token, """
                        {"practiceName":"Restart Test Practice","status":"CLOSED","message":"Restart survival"}
                        """, 201);
                assertTrue(createdStatus.path("id").isIntegralNumber());
                assertEquals(PRACTICE, createdStatus.path("practiceName").asText());
                assertEquals("CLOSED", createdStatus.path("status").asText());
                assertEquals("Restart survival", createdStatus.path("message").asText());
                JsonNode statuses = app.get("/api/status", STAFF_AUTH);
                assertEquals(1, statuses.size());
                savedStatus = statuses.get(0);
                assertEquals(createdStatus.path("id"), savedStatus.path("id"));
                assertEquals(PRACTICE, savedStatus.path("practiceName").asText());
                assertEquals("CLOSED", savedStatus.path("status").asText());
                assertEquals("Restart survival", savedStatus.path("message").asText());
            }

            try (Application app = Application.start(jar, postgres)) {
                app.awaitReady();
                assertEquals(migrations, migrationHistory(postgres), "Restart must not rerun or alter migrations");
                JsonNode dashboard = app.get("/api/dashboard/data", STAFF_AUTH);
                assertEquals(7, dashboard.path("regions").size());
                assertEquals(96, dashboard.path("cells").size());
                assertTrue(dashboard.path("mode").path("demo").isBoolean());
                assertFalse(dashboard.path("mode").path("demo").asBoolean());
                JsonNode accounts = app.get("/api/kvb/accounts", STAFF_AUTH);
                assertEquals(1, accounts.size());
                assertEquals(USERNAME, accounts.get(0).path("username").asText());
                assertEquals(PRACTICE, accounts.get(0).path("practiceName").asText());
                JsonNode statuses = app.get("/api/status", STAFF_AUTH);
                assertEquals(1, statuses.size());
                assertEquals(savedStatus, statuses.get(0));
                JsonNode user = app.get("/auth/me", "Bearer " + token);
                assertEquals(USERNAME, user.path("id").asText());
                assertEquals(PRACTICE, user.path("displayName").asText());
                login(app);
            }
        }
    }

    private static String login(Application app) throws Exception {
        JsonNode response = app.post("/auth/login", null, """
                {"username":"restart-practice","password":"restart-practice-password","deviceName":"Integration test"}
                """, 200);
        assertEquals(USERNAME, response.path("user").path("id").asText());
        assertEquals(PRACTICE, response.path("user").path("displayName").asText());
        String token = response.path("accessToken").asText();
        assertFalse(token.isBlank());
        return token;
    }

    private record Migration(int rank, String version, String description, String script, Integer checksum,
                             boolean success, Timestamp installedOn, int executionTime) {}

    private static List<Migration> migrationHistory(PostgreSQLContainer postgres) throws Exception {
        List<Migration> migrations = new ArrayList<>();
        try (var connection = DriverManager.getConnection(postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword());
             var statement = connection.createStatement();
             var rows = statement.executeQuery("SELECT installed_rank, version, description, script, checksum, "
                     + "success, installed_on, execution_time FROM flyway_schema_history ORDER BY installed_rank")) {
            while (rows.next()) {
                migrations.add(new Migration(rows.getInt(1), rows.getString(2), rows.getString(3), rows.getString(4),
                        (Integer) rows.getObject(5), rows.getBoolean(6), rows.getTimestamp(7), rows.getInt(8)));
            }
        }
        return migrations;
    }

    private static void assertMigration(Migration migration, int rank, String version, String script) {
        assertEquals(rank, migration.rank());
        assertEquals(version, migration.version());
        assertEquals(script, migration.script());
        assertTrue(migration.success());
        assertTrue(migration.checksum() != null, "Versioned migration must have a checksum");
    }

    private static final class Application implements AutoCloseable {
        private static final Pattern PORT = Pattern.compile("Tomcat started on ports?:?\\s*(\\d+)");
        private final Process process;
        private final Path log;
        private int port;

        private Application(Process process, Path log) {
            this.process = process;
            this.log = log;
        }

        static Application start(Path jar, PostgreSQLContainer postgres) throws IOException {
            Path log = Files.createTempFile("planb-production-it-", ".log");
            try {
                ProcessBuilder builder = new ProcessBuilder(Path.of(System.getProperty("java.home"), "bin", "java").toString(),
                        "-jar", jar.toString(), "--spring.profiles.active=prod", "--spring.config.location=classpath:/",
                        "--server.address=127.0.0.1", "--server.port=0")
                        .redirectErrorStream(true).redirectOutput(log.toFile());
                var environment = builder.environment();
                environment.keySet().removeIf(key -> key.startsWith("SPRING_") || key.startsWith("SERVER_")
                        || key.startsWith("MANAGEMENT_") || key.startsWith("INSTHEALTHCOM_")
                        || key.equals("JAVA_TOOL_OPTIONS") || key.equals("JDK_JAVA_OPTIONS")
                        || key.equals("_JAVA_OPTIONS") || key.equals("CORS_ORIGINS"));
                environment.put("DB_URL", postgres.getJdbcUrl());
                environment.put("DB_USERNAME", postgres.getUsername());
                environment.put("CORS_ORIGINS", "https://approved.example");
                environment.put("DB_PASSWORD", postgres.getPassword());
                environment.put("STAFF_AUTH_USERNAME", STAFF_USERNAME);
                environment.put("STAFF_AUTH_PASSWORD", STAFF_PASSWORD);
                return new Application(builder.start(), log);
            } catch (IOException | RuntimeException e) {
                Files.deleteIfExists(log);
                throw e;
            }
        }

        void awaitReady() throws Exception {
            long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(60);
            String lastResponse = "no response";
            while (process.isAlive() && System.nanoTime() < deadline) {
                if (port == 0) {
                    Matcher match = PORT.matcher(Files.readString(log));
                    if (match.find()) port = Integer.parseInt(match.group(1));
                }
                if (port != 0) {
                    try {
                        HttpResponse<String> response = send("GET", "/q/health/ready", null, null);
                        lastResponse = response.statusCode() + " " + response.body();
                        if (response.statusCode() == 200 && "UP".equals(JSON.readTree(response.body()).path("status").asText())) {
                            return;
                        }
                    } catch (IOException unavailable) {
                        lastResponse = unavailable.toString();
                    }
                }
                Thread.sleep(100);
            }
            throw new AssertionError("Production application did not become ready (" + lastResponse + "):\n" + Files.readString(log));
        }

        JsonNode get(String path, String authorization) throws Exception {
            return jsonResponse(send("GET", path, authorization, null), 200);
        }
        void assertProductionCors() throws Exception {
            HttpResponse<String> allowed = corsRequest("GET", "/hello", "https://approved.example");
            assertEquals(200, allowed.statusCode());
            assertEquals("https://approved.example", allowed.headers().firstValue("Access-Control-Allow-Origin").orElse(""));
            for (String origin : List.of("https://unlisted.example", "https://approved.example:443", "http://localhost:3000")) {
                HttpResponse<String> rejected = corsRequest("GET", "/hello", origin);
                assertEquals(403, rejected.statusCode(), origin);
                assertTrue(rejected.headers().firstValue("Access-Control-Allow-Origin").isEmpty(), origin);
            }
            HttpResponse<String> staffWrite = corsRequest("POST", "/api/kvb/accounts", "https://approved.example");
            assertEquals(403, staffWrite.statusCode(), "Allowed CORS origin must not authorize cross-origin staff writes");
        }

        private HttpResponse<String> corsRequest(String method, String path, String origin) throws Exception {
            HttpRequest.Builder request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path))
                    .timeout(Duration.ofSeconds(5)).header("Origin", origin);
            if ("POST".equals(method)) {
                request.header("Authorization", STAFF_AUTH).header("X-Requested-With", "XMLHttpRequest")
                        .header("Content-Type", "application/json");
            }
            request.method(method, "POST".equals(method)
                    ? HttpRequest.BodyPublishers.ofString("{}") : HttpRequest.BodyPublishers.noBody());
            return HTTP.send(request.build(), HttpResponse.BodyHandlers.ofString());
        }


        JsonNode post(String path, String authorization, String body, int expectedStatus) throws Exception {
            return jsonResponse(send("POST", path, authorization, body), expectedStatus);
        }

        private JsonNode jsonResponse(HttpResponse<String> response, int expectedStatus) throws Exception {
            assertEquals(expectedStatus, response.statusCode(), "HTTP " + response.uri() + ": " + response.body());
            return JSON.readTree(response.body());
        }

        private HttpResponse<String> send(String method, String path, String authorization, String body) throws Exception {
            HttpRequest.Builder request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path))
                    .timeout(Duration.ofSeconds(5));
            if (authorization != null) request.header("Authorization", authorization);
            if (body != null) {
                request.header("Content-Type", "application/json");
                request.header("X-Requested-With", "XMLHttpRequest");
            }
            request.method(method, body == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(body));
            return HTTP.send(request.build(), HttpResponse.BodyHandlers.ofString());
        }

        @Override
        public void close() throws Exception {
            try {
                process.destroy();
                try {
                    if (!process.waitFor(5, TimeUnit.SECONDS)) {
                        process.destroyForcibly();
                        process.waitFor();
                    }
                } catch (InterruptedException interrupted) {
                    process.destroyForcibly();
                    boolean stopped = false;
                    while (!stopped) {
                        try {
                            process.waitFor();
                            stopped = true;
                        } catch (InterruptedException again) {
                            // Reap the child before propagating the interruption.
                        }
                    }
                    Thread.currentThread().interrupt();
                    throw interrupted;
                }
            } finally {
                Files.deleteIfExists(log);
            }
        }
    }
}
