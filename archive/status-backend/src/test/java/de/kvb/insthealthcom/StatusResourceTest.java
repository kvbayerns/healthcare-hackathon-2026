package de.kvb.insthealthcom;

import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.junit.TestProfile;
import io.restassured.http.ContentType;
import org.junit.jupiter.api.Test;

import static io.restassured.RestAssured.given;
import static de.kvb.insthealthcom.TestRequests.staff;
import static de.kvb.insthealthcom.TestRequests.practice;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.hamcrest.Matchers.is;

@QuarkusTest
@TestProfile(TestSecurityProfile.class)
class StatusResourceTest {

    @Test
    void servesDashboard() {
        given()
                .when().get("/")
                .then()
                .statusCode(200)
                .body(containsString("Plan B · KVB"));
        given()
                .when().get("/starter.html")
                .then()
                .statusCode(200)
                .body(containsString("InstHealthCom Status Dashboard"));
    }

    @Test
    void listsAndCreatesStatus() {
        staff()
                .when().get("/api/status")
                .then()
                .statusCode(200)
                .body("size()", greaterThanOrEqualTo(2));

        practice("Praxis Test (synthetic)")
                .contentType(ContentType.JSON)
                .body("""
                        {"practiceName":"Praxis Test (synthetic)","status":"CLOSED","message":"Flooded basement"}
                        """)
                .when().post("/api/status")
                .then()
                .statusCode(201)
                .body("practiceName", is("Praxis Test (synthetic)"))
                .body("status", is("CLOSED"));
    }

    @Test
    void rejectsMissingRequiredFields() {
        practice("Praxis Test (synthetic)")
                .contentType(ContentType.JSON)
                .body("""
                        {"practiceName":"","status":"OPERATIONAL"}
                        """)
                .when().post("/api/status")
                .then()
                .statusCode(400);
    }

    @Test
    void exposesHealthEndpoint() {
        given()
                .when().get("/q/health/live")
                .then()
                .statusCode(200)
                .body("status", is("UP"));
    }
}
