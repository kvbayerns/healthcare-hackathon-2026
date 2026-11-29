package de.kvb.insthealthcom;

import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.junit.QuarkusTestProfile;
import io.quarkus.test.junit.TestProfile;
import org.junit.jupiter.api.Test;

import java.util.Map;

import static io.restassured.RestAssured.given;

@QuarkusTest
@TestProfile(UnconfiguredStaffAuthTest.NoStaffProfile.class)
class UnconfiguredStaffAuthTest {
    public static class NoStaffProfile implements QuarkusTestProfile {
        @Override
        public Map<String, String> getConfigOverrides() {
            return Map.of("staff.auth.username", "", "staff.auth.password", "");
        }
    }

    @Test
    void absentCredentialsNeverGrantStaffAccess() {
        given().auth().preemptive().basic(TestSecurityProfile.USERNAME, TestSecurityProfile.PASSWORD)
                .when().get("/api/kvb/accounts").then().statusCode(401);
        given().when().get("/auth/staff").then().statusCode(401);
    }
}
