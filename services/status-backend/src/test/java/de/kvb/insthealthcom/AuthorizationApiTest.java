package de.kvb.insthealthcom;

import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.junit.TestProfile;
import io.restassured.http.ContentType;
import org.junit.jupiter.api.Test;

import static de.kvb.insthealthcom.TestRequests.practice;
import static de.kvb.insthealthcom.TestRequests.staff;
import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.is;

@QuarkusTest
@TestProfile(TestSecurityProfile.class)
class AuthorizationApiTest {
    @Test
    void browserLoginAndDashboardRequireStaffCredentials() {
        given().redirects().follow(false).when().get("/auth/staff").then().statusCode(401)
                .header("WWW-Authenticate", containsString("Basic"));
        given().auth().preemptive().basic(TestSecurityProfile.USERNAME, "wrong")
                .when().get("/api/dashboard/data").then().statusCode(401);
        practice("Authorized Practice").when().get("/auth/staff").then().statusCode(401);
        given().when().get("/api/dashboard/state").then().statusCode(401)
                .header("WWW-Authenticate", containsString("Basic"));
        staff().redirects().follow(false).when().get("/auth/staff").then().statusCode(303)
                .header("Location", containsString("/"));
        staff().when().get("/api/dashboard/state").then().statusCode(200);
    }

    @Test
    void practiceIdentityIsTokenOnlyAndRolesCannotBeInterchanged() {
        given().header("X-Practice-Name", "Someone%20Else").when().get("/api/practice/messages").then().statusCode(401);
        given().header("X-Practice-Name", "Someone%20Else").contentType(ContentType.JSON)
                .body("{\"practiceName\":\"Someone Else\",\"status\":\"CLOSED\"}")
                .when().post("/api/status").then().statusCode(401);
        staff().when().get("/api/practice/messages").then().statusCode(401);
        staff().contentType(ContentType.JSON).body("{\"practiceName\":\"Other\",\"status\":\"CLOSED\"}")
                .when().post("/api/status").then().statusCode(401);
        practice("Authorized Practice").header("X-Practice-Name", "Someone%20Else").contentType(ContentType.JSON)
                .body("{\"text\":\"hello\"}").when().post("/api/practice/notes")
                .then().statusCode(201).body("practiceName", is("Authorized Practice"));
        practice("Authorized Practice").header("X-Practice-Name", "Someone%20Else").contentType(ContentType.JSON)
                .body("{\"practiceName\":\"Someone Else\",\"status\":\"CLOSED\"}")
                .when().post("/api/status").then().statusCode(201).body("practiceName", is("Authorized Practice"));
    }

    @Test
    void everyPracticeSurfaceRequiresAValidBearerToken() {
        String[][] routes = {
                {"GET", "/api/practice/messages"}, {"POST", "/api/practice/messages/1/answers"},
                {"GET", "/api/practice/notes"}, {"POST", "/api/practice/notes"},
                {"GET", "/api/practice/disruptions"}, {"POST", "/api/practice/disruptions"},
                {"POST", "/api/practice/disruptions/1/resolve"}, {"POST", "/api/status"},
                {"GET", "/auth/me"}, {"POST", "/auth/logout"}
        };
        for (String[] route : routes) {
            given().contentType(ContentType.JSON).header("X-Practice-Name", "Someone%20Else")
                    .when().request(route[0], route[1]).then().statusCode(401);
            staff().contentType(ContentType.JSON).when().request(route[0], route[1]).then().statusCode(401);
            given().contentType(ContentType.JSON).header("Authorization", "Bearer invalid").when().request(route[0], route[1]).then().statusCode(401);
        }
    }

    @Test
    void everyAdministrativeSurfaceRejectsAnonymousAndPracticeCredentials() {
        String[][] routes = {
                {"GET", "/api/status"}, {"GET", "/api/dashboard/data"}, {"GET", "/api/dashboard/state"},
                {"PUT", "/api/dashboard/state"}, {"PUT", "/api/dashboard/offices/1/status"},
                {"POST", "/api/dashboard/reset"}, {"GET", "/api/kvb/accounts"},
                {"POST", "/api/kvb/accounts"}, {"POST", "/api/kvb/accounts/noone/block"},
                {"GET", "/api/kvb/messages"}, {"POST", "/api/kvb/messages"},
                {"GET", "/api/kvb/messages/1/answers"}, {"GET", "/api/kvb/notes"},
                {"POST", "/api/kvb/notes/1/read"}, {"GET", "/api/kvb/disruptions"},
                {"POST", "/api/kvb/disruptions/1/resolve"}, {"GET", "/api/kvb/activity"},
                {"GET", "/api/kvb/activity/noone/timeline"}
        };
        for (String[] route : routes) {
            given().contentType(ContentType.JSON).header("X-Requested-With", "XMLHttpRequest").when().request(route[0], route[1]).then().statusCode(401);
            practice("Authorized Practice").contentType(ContentType.JSON).header("X-Requested-With", "XMLHttpRequest")
                    .when().request(route[0], route[1]).then().statusCode(401);
        }
    }

    @Test
    void staffMutationsRequireCsrfHeaderAndRejectCrossOrigin() {
        given().auth().preemptive().basic(TestSecurityProfile.USERNAME, TestSecurityProfile.PASSWORD)
                .when().post("/api/dashboard/reset").then().statusCode(403);
        staff().header("Origin", "https://attacker.example").when().post("/api/dashboard/reset").then().statusCode(403);
        staff().header("Sec-Fetch-Site", "cross-site").when().post("/api/dashboard/reset").then().statusCode(403);
        staff().header("Origin", "http://localhost:" + io.restassured.RestAssured.port)
                .header("Sec-Fetch-Site", "same-origin").contentType(ContentType.JSON).body("{}")
                .when().post("/api/kvb/accounts").then().statusCode(400);
        // Missing business data reaches the resource only when authorization and CSRF checks pass.
        staff().contentType(ContentType.JSON).body("{}").when().post("/api/kvb/accounts").then().statusCode(400);
    }
}
