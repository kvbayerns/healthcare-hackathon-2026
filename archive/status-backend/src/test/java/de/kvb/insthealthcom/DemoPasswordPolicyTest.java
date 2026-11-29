package de.kvb.insthealthcom;

import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.junit.QuarkusTestProfile;
import io.quarkus.test.junit.TestProfile;
import io.restassured.http.ContentType;
import org.junit.jupiter.api.Test;

import java.util.Map;

import static io.restassured.RestAssured.given;
import static de.kvb.insthealthcom.TestRequests.staff;

@QuarkusTest
@TestProfile(DemoPasswordPolicyTest.DemoProfile.class)
class DemoPasswordPolicyTest {

    public static class DemoProfile implements QuarkusTestProfile {
        @Override
        public Map<String, String> getConfigOverrides() {
            return Map.of("insthealthcom.demo.allow-short-passwords", "true",
                    "staff.auth.username", TestSecurityProfile.USERNAME, "staff.auth.password", TestSecurityProfile.PASSWORD);
        }
    }

    @Test
    void demoPasswordCanBeUsedToSignIn() {
        staff().contentType(ContentType.JSON)
                .body("{\"username\":\"demo\",\"practiceName\":\"Synthetic Demo\",\"password\":\"123\"}")
                .when().post("/api/kvb/accounts").then().statusCode(400);
        staff().contentType(ContentType.JSON)
                .body("{\"username\":\"demo\",\"practiceName\":\"Synthetic Demo\",\"password\":\"1234\"}")
                .when().post("/api/kvb/accounts").then().statusCode(201);
        given().contentType(ContentType.JSON)
                .body("{\"username\":\"demo\",\"password\":\"1234\"}")
                .when().post("/auth/login").then().statusCode(200);
    }
}
