package de.kvb.insthealthcom.web;

import io.restassured.http.ContentType;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

import static io.restassured.RestAssured.given;
import static de.kvb.insthealthcom.web.TestRequests.staff;

@TestPropertySource(properties = "insthealthcom.demo.allow-short-passwords=true")
class DemoPasswordPolicyTest extends SpringApiTest {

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
