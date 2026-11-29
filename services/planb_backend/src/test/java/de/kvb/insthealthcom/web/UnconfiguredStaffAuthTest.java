package de.kvb.insthealthcom.web;

import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

import static io.restassured.RestAssured.given;

@TestPropertySource(properties = {"staff.auth.username=", "staff.auth.password="})
class UnconfiguredStaffAuthTest extends SpringApiTest {
    @Test
    void absentCredentialsNeverGrantStaffAccess() {
        given().auth().preemptive().basic(TestSecurityProfile.USERNAME, TestSecurityProfile.PASSWORD)
                .when().get("/api/kvb/accounts").then().statusCode(401);
        given().when().get("/auth/staff").then().statusCode(401);
    }
}
