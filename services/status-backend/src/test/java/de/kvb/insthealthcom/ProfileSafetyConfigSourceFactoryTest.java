package de.kvb.insthealthcom;

import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;

class ProfileSafetyConfigSourceFactoryTest {
    @Test
    void onlyMatchingProfilesAndIsolatedDatabasesAreAllowed() {
        assertDoesNotThrow(() -> ProfileSafetyConfigSourceFactory.validate(List.of("demo"), "demo", "jdbc:h2:mem:demo"));
        assertDoesNotThrow(() -> ProfileSafetyConfigSourceFactory.validate(List.of("dev"), "demo", "jdbc:h2:mem:demo"));
        assertDoesNotThrow(() -> ProfileSafetyConfigSourceFactory.validate(List.of("test"), "demo", "jdbc:h2:mem:test"));
        assertDoesNotThrow(() -> ProfileSafetyConfigSourceFactory.validate(List.of("prod"), "prod", "jdbc:postgresql://db/live"));
        assertDoesNotThrow(() -> ProfileSafetyConfigSourceFactory.validate(List.of("prod"), "prod", null));
        assertThrows(IllegalStateException.class, () -> ProfileSafetyConfigSourceFactory.validate(List.of("prod", "demo"), "demo", "jdbc:h2:mem:demo"));
        assertThrows(IllegalStateException.class, () -> ProfileSafetyConfigSourceFactory.validate(List.of("demo", "prod"), "prod", "jdbc:postgresql://db/live"));
        assertThrows(IllegalStateException.class, () -> ProfileSafetyConfigSourceFactory.validate(List.of("prod"), "demo", "jdbc:postgresql://db/live"));
        assertThrows(IllegalStateException.class, () -> ProfileSafetyConfigSourceFactory.validate(List.of("demo"), "prod", "jdbc:postgresql://db/live"));
        assertThrows(IllegalStateException.class, () -> ProfileSafetyConfigSourceFactory.validate(List.of("demo"), "demo", "jdbc:postgresql://db/live"));
        assertThrows(IllegalStateException.class, () -> ProfileSafetyConfigSourceFactory.validate(List.of("demo"), "demo", "jdbc:h2:file:live"));
        assertThrows(IllegalStateException.class, () -> ProfileSafetyConfigSourceFactory.validate(List.of("prod"), "prod", "jdbc:h2:mem:demo"));
    }
}
