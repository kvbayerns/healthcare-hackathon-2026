package de.kvb.insthealthcom;

import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.junit.TestProfile;
import io.restassured.http.ContentType;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.MethodOrderer;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestMethodOrder;

import static io.restassured.RestAssured.given;
import static de.kvb.insthealthcom.TestRequests.staff;
import static de.kvb.insthealthcom.TestRequests.practice;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.notNullValue;
import static org.hamcrest.Matchers.nullValue;

/** Login (Flutter HttpAuthService format), token = identity (G2), 401 on revoke/block (G5), server-stored disruptions (S1-S5). */
@QuarkusTest
@TestProfile(TestSecurityProfile.class)
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class AuthAndDisruptionsTest {
    @BeforeEach
    @AfterEach
    void clearLoginThrottle() {
        AuthResource.FAILS.clear();
    }


    static String account(String user, String practice) {
        return staff().contentType(ContentType.JSON).body("{\"username\":\"%s\",\"practiceName\":\"%s\"}".formatted(user, practice))
                .when().post("/api/kvb/accounts").then().statusCode(201).body("password", notNullValue()).extract().path("password");
    }

    static String login(String user, String password) {
        return given().contentType(ContentType.JSON).body("{\"username\":\"%s\",\"password\":\"%s\",\"deviceName\":\"Test-iPhone\"}".formatted(user, password))
                .when().post("/auth/login").then().statusCode(200)
                .body("user.displayName", notNullValue()).body("user.roles", contains("user"))
                .extract().path("accessToken");
    }

    @Test
    @Order(1)
    void loginTokenIsTheIdentityAndCannotBeSpoofed() {
        String pw = account("koch", "Praxis Dr. Koch");
        given().contentType(ContentType.JSON).body("{\"username\":\"koch\",\"password\":\"falsch-falsch\"}").when().post("/auth/login").then().statusCode(401);
        String token = login("KOCH", pw); // usernames are case-insensitive
        given().header("Authorization", "Bearer " + token).when().get("/auth/me").then().statusCode(200).body("id", is("koch")).body("displayName", is("Praxis Dr. Koch"));

        // A message to Koch arrives with the token alone (no X-Practice-Name), and a forged header is ignored.
        String id = staff().contentType(ContentType.JSON).body("{\"type\":\"INFO\",\"title\":\"Nur Koch\",\"recipients\":[\"Praxis Dr. Koch\"]}")
                .when().post("/api/kvb/messages").then().statusCode(201).extract().path("id");
        given().header("Authorization", "Bearer " + token).when().get("/api/practice/messages").then().statusCode(200).body("id", hasItem(id));
        given().header("Authorization", "Bearer " + token).header("X-Practice-Name", "Praxis%20Fremd").when().get("/api/practice/messages")
                .then().statusCode(200).body("id", hasItem(id));
        given().header("Authorization", "Bearer " + token).contentType(ContentType.JSON)
                .body("{\"practiceName\":\"Praxis Fremd\",\"status\":\"CLOSED\",\"message\":\"spoof\"}").when().post("/api/status").then()
                .statusCode(201).body("practiceName", is("Praxis Dr. Koch"));

        given().header("Authorization", "Bearer kaputt").when().get("/api/practice/messages").then().statusCode(401);
        given().header("Authorization", "Bearer " + token).when().post("/auth/logout").then().statusCode(204);
        given().header("Authorization", "Bearer " + token).when().get("/api/practice/messages").then().statusCode(401);
        given().header("Authorization", "Bearer " + token).when().get("/auth/me").then().statusCode(401);
    }

    @Test
    @Order(2)
    void kvbBlockSignsOutEveryDevice() {
        String pw = account("lang", "Praxis Dr. Lang");
        String phone = login("lang", pw), tablet = login("lang", pw);
        staff().when().get("/api/kvb/accounts").then().statusCode(200).body("find { it.username == 'lang' }.devices", is(2))
                .body("password", not(hasItem(notNullValue())));
        staff().contentType(ContentType.JSON).body("{\"blocked\":true}").when().post("/api/kvb/accounts/lang/block").then().statusCode(204);
        for (String t : new String[]{phone, tablet}) {
            given().header("Authorization", "Bearer " + t).when().get("/api/practice/messages").then().statusCode(401);
        }
        given().contentType(ContentType.JSON).body("{\"username\":\"lang\",\"password\":\"" + pw + "\"}").when().post("/auth/login").then().statusCode(401);
        staff().contentType(ContentType.JSON).body("{\"blocked\":false}").when().post("/api/kvb/accounts/lang/block").then().statusCode(204);
        login("lang", pw);
        staff().contentType(ContentType.JSON).body("{\"blocked\":true}").when().post("/api/kvb/accounts/niemand/block").then().statusCode(404);
    }

    @Test
    @Order(3)
    void disruptionsAreStoredSharedAndFollowTheAppRules() {
        String token = login("berg", account("berg", "Praxis Dr. Berg"));
        String auth = "Bearer " + token;
        String flood = given().header("Authorization", auth).contentType(ContentType.JSON).body("{\"kind\":\"flood\",\"note\":\"Keller\",\"clientId\":\"dev-1\"}")
                .when().post("/api/practice/disruptions").then().statusCode(201).body("practiceName", is("Praxis Dr. Berg")).body("resolvedAt", nullValue())
                .extract().path("id");
        // Offline retry with the same clientId: same disruption, not a second one (S5).
        given().header("Authorization", auth).contentType(ContentType.JSON).body("{\"kind\":\"flood\",\"note\":\"Keller\",\"clientId\":\"dev-1\"}")
                .when().post("/api/practice/disruptions").then().statusCode(201).body("id", is(flood));
        String power = given().header("Authorization", auth).contentType(ContentType.JSON).body("{\"kind\":\"power\"}")
                .when().post("/api/practice/disruptions").then().statusCode(201).extract().path("id");

        // A second device of the same practice sees both (G3/S2); another practice sees none of them.
        String second = login("berg", resetAndGet("berg", "Praxis Dr. Berg")); // a new password keeps the first device signed in
        given().header("Authorization", "Bearer " + second).when().get("/api/practice/disruptions").then().statusCode(200).body("id", contains(power, flood));
        practice("Praxis Andere").when().get("/api/practice/disruptions").then().body("id", not(hasItem(flood)));
        practice("Praxis Andere").when().post("/api/practice/disruptions/" + flood + "/resolve").then().statusCode(404);

        given().header("Authorization", auth).when().post("/api/practice/disruptions/" + power + "/resolve").then().statusCode(200).body("resolvedBy", is("practice"));
        staff().when().get("/api/status?since=2000-01-01T00:00:00Z").then()
                .body("find { it.practiceName == 'Praxis Dr. Berg' }.message", is("Störung behoben: Stromausfall. Weiter offen: Hochwasser"))
                .body("find { it.practiceName == 'Praxis Dr. Berg' }.status", is("LIMITED"));

        staff().when().post("/api/kvb/disruptions/" + flood + "/resolve").then().statusCode(200).body("resolvedBy", is("kvb"));
        staff().when().get("/api/status?since=2000-01-01T00:00:00Z").then()
                .body("find { it.practiceName == 'Praxis Dr. Berg' }.message", is("Störung behoben: Hochwasser (durch KVB)"))
                .body("find { it.practiceName == 'Praxis Dr. Berg' }.status", is("OPERATIONAL"));
        given().header("Authorization", auth).when().get("/api/practice/disruptions").then().body("size()", is(0));
        given().header("Authorization", auth).when().get("/api/practice/disruptions?state=resolved").then().body("size()", is(2));
        staff().when().get("/api/kvb/disruptions?state=all").then().statusCode(200).body("id", hasItem(flood));
        given().header("Authorization", auth).contentType(ContentType.JSON).body("{\"kind\":\"tsunami\"}").when().post("/api/practice/disruptions").then().statusCode(400);
        staff().when().get("/api/kvb/disruptions?state=kaputt").then().statusCode(400);
    }

    @Test
    @Order(99)
    void bruteForceIsSlowedDown() {
        for (int i = 0; i < 5; i++) {
            given().contentType(ContentType.JSON).body("{\"username\":\"koch\",\"password\":\"raten-" + i + "\"}").when().post("/auth/login").then().statusCode(401);
        }
        given().contentType(ContentType.JSON).body("{\"username\":\"koch\",\"password\":\"egal-egal\"}").when().post("/auth/login").then().statusCode(429);
    }

    /** Issues a new password (as the KVB would) and returns it, so a second device can sign in. */
    static String resetAndGet(String user, String practice) {
        return account(user, practice);
    }
}
