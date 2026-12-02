package de.kvb.insthealthcom;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.boot.Banner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.WebApplicationType;
import org.springframework.boot.context.event.ApplicationPreparedEvent;
import org.springframework.context.ApplicationListener;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class ProfileSafetyTest {
    @TempDir Path tempDir;

    @Test
    void isolatedDemoDevAndTestAndExplicitPostgresProductionReachContextPreparation() {
        for (String profile : List.of("demo", "dev", "test")) {
            assertAccepted(profile);
            assertAccepted(profile, "--spring.datasource.url=jdbc:h2:mem:profile-test;DB_CLOSE_DELAY=-1");
        }
        assertAccepted("prod", "--spring.datasource.url=jdbc:postgresql://db/live",
                "--spring.datasource.username=operator", "--spring.datasource.password=secret");
    }

    @Test
    void conflictingProfilesAndIncompatibleDatabasesAreRejectedBeforeMutation() {
        for (String profile : List.of("demo", "dev", "test")) {
            assertRejected(profile + ",prod", "profile");
            assertRejected("prod," + profile, "profile");
            assertRejected(profile, "in-memory H2", "--spring.datasource.url=jdbc:postgresql://db/live");
            Path database = tempDir.resolve("unsafe-" + profile);
            assertRejected(profile, "in-memory H2", "--spring.datasource.url=jdbc:h2:file:" + database);
            assertFalse(Files.exists(Path.of(database + ".mv.db")),
                    "Unsafe " + profile + " startup created a database");
        }
        assertRejected("dev,test", "profile");
        assertRejected("prod", "PostgreSQL", "--spring.datasource.url=jdbc:h2:mem:wrong;DB_CLOSE_DELAY=-1");
    }

    @Test
    void productionRequiresCredentialsAndSafeMigrationAndSchemaSettings() {
        String url = "--spring.datasource.url=jdbc:postgresql://db/live";
        String user = "--spring.datasource.username=operator";
        String password = "--spring.datasource.password=secret";
        assertRejected("prod", "spring.datasource.username", url, "--spring.datasource.username=", password);
        assertRejected("prod", "spring.datasource.password", url, user, "--spring.datasource.password=");
        for (String[] unsafe : new String[][] {
                {"spring.jpa.hibernate.ddl-auto", "update"},
                {"spring.jpa.generate-ddl", "true"},
                {"spring.sql.init.mode", "always"},
                {"spring.flyway.enabled", "false"},
                {"spring.flyway.baseline-on-migrate", "true"},
                {"spring.flyway.clean-disabled", "false"},
                {"spring.flyway.validate-on-migrate", "false"},
                {"spring.flyway.locations", "classpath:other"},
                {"spring.flyway.url", "jdbc:postgresql://other/live"},
                {"spring.jpa.properties.hibernate.hbm2ddl.import_files", "import.sql"},
                {"spring.jpa.properties.hibernate.hbm2ddl.auto", "create"},
                {"spring.jpa.properties.jakarta.persistence.schema-generation.database.action", "drop-and-create"}
        }) {
            assertRejected("prod", unsafe[0], url, user, password, "--" + unsafe[0] + "=" + unsafe[1]);
        }
    }

    @Test
    void forwardedHeadersRequireAnExplicitTrustedProxyForEitherProperty() {
        assertAccepted("demo", "--server.request.header.forwarded.strategy=none");
        assertAccepted("demo", "--server.forward-headers-strategy=none");
        assertRejected("demo", "Forwarded headers", "--server.request.header.forwarded.strategy=framework");
        assertRejected("demo", "Forwarded headers", "--server.forward-headers-strategy=framework");
        assertRejected("demo", "explicitly trusted proxies", "--server.request.header.forwarded.strategy=web-server");
        assertRejected("demo", "explicitly trusted proxies", "--server.forward-headers-strategy=native");
        assertRejected("demo", "explicitly trusted proxies", "--server.request.header.forwarded.strategy=web-server",
                "--server.tomcat.remoteip.internal-proxies=.*");
        assertAccepted("demo", "--server.request.header.forwarded.strategy=web-server",
                "--server.tomcat.remoteip.internal-proxies=127\\.0\\.0\\.1");
        assertAccepted("demo", "--server.forward-headers-strategy=native",
                "--server.tomcat.remoteip.internal-proxies=127\\.0\\.0\\.1");
        assertRejected("demo", "Conflicting", "--server.request.header.forwarded.strategy=none",
                "--server.forward-headers-strategy=none");
    }

    private static void assertAccepted(String profile, String... options) {
        assertThrows(StartupReached.class, () -> start(profile, options));
    }

    private static void assertRejected(String profile, String reason, String... options) {
        IllegalStateException error = assertThrows(IllegalStateException.class, () -> start(profile, options));
        assertTrue(error.getMessage().contains(reason), () -> "Unexpected startup failure: " + error);
    }

    private static void start(String profile, String... options) {
        SpringApplication app = new SpringApplication(PlanBApplication.class);
        app.setWebApplicationType(WebApplicationType.NONE);
        app.setBannerMode(Banner.Mode.OFF);
        app.setLogStartupInfo(false);
        // EnvironmentPostProcessors have run, but no datasource or Hibernate bean has been created.
        app.addListeners((ApplicationListener<ApplicationPreparedEvent>) event -> { throw new StartupReached(); });
        List<String> args = new ArrayList<>();
        args.add("--spring.profiles.active=" + profile);
        args.addAll(List.of(options));
        app.run(args.toArray(String[]::new));
    }

    private static class StartupReached extends RuntimeException {}
}
