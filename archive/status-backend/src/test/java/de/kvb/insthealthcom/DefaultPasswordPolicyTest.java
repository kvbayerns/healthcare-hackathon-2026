package de.kvb.insthealthcom;

import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.junit.TestProfile;
import io.restassured.http.ContentType;
import org.junit.jupiter.api.Test;

import static de.kvb.insthealthcom.TestRequests.staff;

@QuarkusTest
@TestProfile(TestSecurityProfile.class)
class DefaultPasswordPolicyTest {

    @Test
    void shortPasswordsAreRejectedByDefault() {
        staff().contentType(ContentType.JSON)
                .body("{\"username\":\"policy\",\"practiceName\":\"Synthetic Demo\",\"password\":\"1234\"}")
                .when().post("/api/kvb/accounts").then().statusCode(400);
        staff().contentType(ContentType.JSON)
                .body("{\"username\":\"policy\",\"practiceName\":\"Synthetic Demo\",\"password\":\"1234567890\"}")
                .when().post("/api/kvb/accounts").then().statusCode(201);
    }
}
