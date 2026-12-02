package de.kvb.insthealthcom.config;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.EnvironmentPostProcessor;
import org.springframework.boot.context.properties.bind.Binder;
import org.springframework.core.Ordered;
import org.springframework.core.env.ConfigurableEnvironment;
import org.springframework.core.env.MapPropertySource;

import java.util.Arrays;
import java.util.Map;

/** Fail before auto-configuration can connect to or mutate a database. */
public class ProfileSafety implements EnvironmentPostProcessor, Ordered {
    @Override public int getOrder() { return Ordered.LOWEST_PRECEDENCE; }

    @Override public void postProcessEnvironment(ConfigurableEnvironment environment, SpringApplication application) {
        validate(environment);
        // Avoid Boot's environment-dependent cloud default when no proxy was configured.
        Binder binder = Binder.get(environment);
        if (!binder.bind("server.forward-headers-strategy", String.class).isBound()
                && !binder.bind("server.request.header.forwarded.strategy", String.class).isBound()) {
            environment.getPropertySources().addLast(new MapPropertySource("safeForwardingDefault",
                    Map.of("server.request.header.forwarded.strategy", "none")));
        }
    }

    public static void validate(ConfigurableEnvironment env) {
        String[] profiles = env.getActiveProfiles();
        if (profiles.length == 0) profiles = env.getDefaultProfiles();
        if (profiles.length != 1 || !Arrays.asList("demo", "dev", "test", "prod").contains(profiles[0])) {
            throw new IllegalStateException("Exactly one profile, demo, dev, test or prod, is required");
        }
        String url = env.getProperty("spring.datasource.url", "");
        boolean production = profiles[0].equals("prod");
        if (production) {
            if (!url.startsWith("jdbc:postgresql:") || url.length() <= "jdbc:postgresql:".length())
                throw new IllegalStateException("Production requires a PostgreSQL JDBC URL");
            requireNonBlank(env, "spring.datasource.username");
            requireNonBlank(env, "spring.datasource.password");
            require(env, "spring.jpa.hibernate.ddl-auto", "validate");
            require(env, "spring.flyway.enabled", "true");
            require(env, "spring.jpa.properties.hibernate.hbm2ddl.import_files", "");
            require(env, "insthealthcom.demo.allow-short-passwords", "false", "false");
        } else {
            if (!url.matches("jdbc:h2:mem:[A-Za-z0-9_-]+;DB_CLOSE_DELAY=-1"))
                throw new IllegalStateException("Demo requires an isolated in-memory H2 database");
            require(env, "spring.jpa.hibernate.ddl-auto", "create-drop");
            require(env, "spring.flyway.enabled", "false");
            require(env, "spring.jpa.properties.hibernate.hbm2ddl.import_files", "import.sql,dashboard-seed.sql");
        }
        require(env, "spring.sql.init.mode", "never");
        require(env, "spring.jpa.generate-ddl", "false");
        require(env, "spring.flyway.baseline-on-migrate", "false");
        require(env, "spring.flyway.clean-disabled", "true");
        require(env, "spring.flyway.validate-on-migrate", "true");
        require(env, "spring.flyway.locations", "classpath:db/migration");
        forbid(env, "spring.flyway.url");
        forbid(env, "spring.flyway.user");
        forbid(env, "spring.flyway.password");
        forbid(env, "spring.datasource.hikari.jdbc-url");
        forbid(env, "spring.datasource.hikari.data-source-class-name");
        forbid(env, "spring.datasource.jndi-name");
        forbid(env, "spring.jpa.properties.hibernate.connection.url");
        forbid(env, "spring.jpa.properties.hibernate.connection.datasource");
        forbid(env, "spring.autoconfigure.exclude");
        forbid(env, "spring.flyway.init-sqls");
        forbid(env, "spring.flyway.target");
        forbid(env, "spring.flyway.ignore-migration-patterns");
        forbid(env, "spring.datasource.hikari.connection-init-sql");
        forbid(env, "spring.datasource.hikari.connection-test-query");
        forbid(env, "spring.datasource.driver-class-name");
        forbid(env, "spring.datasource.type");
        for (var source : env.getPropertySources()) {
            if (source instanceof org.springframework.core.env.EnumerablePropertySource<?> enumerable) {
                for (String name : enumerable.getPropertyNames()) {
                    String normalized = name.toLowerCase(java.util.Locale.ROOT).replaceAll("[^a-z0-9]", "");
                    if (normalized.startsWith("springdatasourcehikaridatasourceproperties"))
                        throw new IllegalStateException("Unsafe setting: datasource driver properties");
                }
            }
        }
        forbid(env, "spring.jpa.properties.hibernate.hbm2ddl.auto");
        forbid(env, "spring.jpa.properties.jakarta.persistence.schema-generation.database.action");
        forbid(env, "spring.jpa.properties.jakarta.persistence.schema-generation.scripts.action");
        forbid(env, "spring.jpa.properties.jakarta.persistence.sql-load-script-source");
        forbid(env, "spring.jpa.properties.hibernate.hbm2ddl.import_files_sql_extractor");
        Binder binder = Binder.get(env);
        String legacy = binder.bind("server.forward-headers-strategy", String.class).orElse(null);
        String current = binder.bind("server.request.header.forwarded.strategy", String.class).orElse(null);
        if (legacy != null && current != null)
            throw new IllegalStateException("Conflicting forwarded header strategies");
        boolean nativeProxy = "native".equalsIgnoreCase(legacy) || "web-server".equalsIgnoreCase(current);
        if ((legacy != null && !"none".equalsIgnoreCase(legacy) && !"native".equalsIgnoreCase(legacy))
                || (current != null && !"none".equalsIgnoreCase(current) && !"web-server".equalsIgnoreCase(current)))
            throw new IllegalStateException("Forwarded headers require a trusted native proxy configuration");
        if (nativeProxy) {
            String trusted = binder.bind("server.tomcat.remoteip.internal-proxies", String.class).orElse("");
            if (trusted.isBlank() || trusted.equals(".*"))
                throw new IllegalStateException("Native forwarding requires explicitly trusted proxies");
        }
    }

    private static void require(ConfigurableEnvironment env, String key, String expected) {
        require(env, key, expected, null);
    }
    private static void require(ConfigurableEnvironment env, String key, String expected, String fallback) {
        if (!expected.equalsIgnoreCase(env.getProperty(key, fallback)))
            throw new IllegalStateException("Unsafe setting: " + key + " must be " + expected);
    }
    private static void requireNonBlank(ConfigurableEnvironment env, String key) {
        if (env.getProperty(key, "").isBlank()) throw new IllegalStateException("Missing required " + key);
    }
    private static void forbid(ConfigurableEnvironment env, String key) {
        if (!env.getProperty(key, "").isBlank()) throw new IllegalStateException("Unsafe setting: " + key);
    }
}
