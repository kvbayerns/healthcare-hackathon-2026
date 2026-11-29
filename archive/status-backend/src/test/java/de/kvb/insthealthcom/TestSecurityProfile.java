package de.kvb.insthealthcom;

import io.quarkus.test.junit.QuarkusTestProfile;

import java.util.Map;

public class TestSecurityProfile implements QuarkusTestProfile {
    static final String USERNAME = "test-staff";
    static final String PASSWORD = "test-staff-password";

    @Override
    public Map<String, String> getConfigOverrides() {
        return Map.of("staff.auth.username", USERNAME, "staff.auth.password", PASSWORD);
    }
}
