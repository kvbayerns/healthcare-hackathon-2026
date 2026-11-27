package de.kvb.insthealthcom;

import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import org.junit.jupiter.api.Test;

import static io.restassured.RestAssured.given;

@QuarkusTest
class DefaultPasswordPolicyTest {

    @Test
    void shortPasswordsAreRejectedByDefault() {
        given().contentType(ContentType.JSON)
                .body("{\"username\":\"policy\",\"practiceName\":\"Synthetic Demo\",\"password\":\"1234\"}")
                .when().post("/api/kvb/accounts").then().statusCode(400);
        given().contentType(ContentType.JSON)
                .body("{\"username\":\"policy\",\"practiceName\":\"Synthetic Demo\",\"password\":\"1234567890\"}")
                .when().post("/api/kvb/accounts").then().statusCode(201);
    }
}
