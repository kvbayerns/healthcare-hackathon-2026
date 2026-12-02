package de.kvb.insthealthcom.web;

import io.restassured.http.ContentType;
import org.junit.jupiter.api.Test;

import static de.kvb.insthealthcom.web.TestRequests.staff;

class DefaultPasswordPolicyTest extends SpringApiTest {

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
