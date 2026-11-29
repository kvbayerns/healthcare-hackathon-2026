package de.kvb.insthealthcom;

import io.quarkus.runtime.annotations.StaticInitSafe;
import io.smallrye.config.ConfigSourceContext;
import io.smallrye.config.ConfigSourceFactory;
import org.eclipse.microprofile.config.spi.ConfigSource;

import java.io.IOException;
import java.util.List;
import java.util.Properties;

/** Validate the active profile and database before Quarkus initializes Hibernate. */
@StaticInitSafe
public class ProfileSafetyConfigSourceFactory implements ConfigSourceFactory {
    @Override
    public Iterable<ConfigSource> getConfigSources(ConfigSourceContext context) {
        var properties = new Properties();
        try (var input = getClass().getClassLoader().getResourceAsStream("build-profile.properties")) {
            if (input == null) throw new IllegalStateException("Missing build profile");
            properties.load(input);
        } catch (IOException e) {
            throw new IllegalStateException("Cannot read build profile", e);
        }
        var value = context.getValue("quarkus.datasource.jdbc.url");
        validate(context.getProfiles(), properties.getProperty("profile"), value == null ? null : value.getValue());
        if (context.getProfiles().contains("prod")) {
            require(context, "quarkus.hibernate-orm.schema-management.strategy", "validate");
            require(context, "quarkus.hibernate-orm.sql-load-script", "no-file");
            require(context, "quarkus.flyway.migrate-at-start", "true");
            require(context, "quarkus.flyway.baseline-on-migrate", "false");
            require(context, "quarkus.flyway.clean-disabled", "true");
        }
        return List.of();
    }

    private static void require(ConfigSourceContext context, String name, String expected) {
        var value = context.getValue(name);
        if (value == null || !expected.equalsIgnoreCase(value.getValue())) {
            throw new IllegalStateException("Production requires " + name + "=" + expected);
        }
    }

    static void validate(List<String> profiles, String buildProfile, String url) {
        if (profiles.size() != 1) {
            throw new IllegalStateException("Exactly one Quarkus profile is required");
        }
        String profile = profiles.get(0);
        boolean demo = profile.equals("demo") || profile.equals("dev") || profile.equals("test");
        if (demo && "demo".equals(buildProfile)) {
            if (url == null || !url.startsWith("jdbc:h2:mem:")) {
                throw new IllegalStateException("Demo requires an in-memory H2 database");
            }
        } else if (profile.equals("prod") && "prod".equals(buildProfile)) {
            if (url != null && !url.isBlank() && !url.startsWith("jdbc:postgresql:")) {
                throw new IllegalStateException("Production requires a PostgreSQL database");
            }
        } else {
            throw new IllegalStateException("Runtime profile does not match the demo or production build");
        }
    }
}
