package de.kvb.insthealthcom;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import org.junit.jupiter.api.Test;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.greaterThan;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.not;

@QuarkusTest
class DashboardDataTest {
    private ObjectNode state() throws Exception {
        return (ObjectNode) new ObjectMapper().readTree(given().when().get("/api/dashboard/state").asString());
    }

    @Test
    void dashboardBootstrapsFromTheDatabaseApi() {
        given().when().get("/").then().statusCode(200)
                .body(containsString("/dashboard-loader.js"))
                .body(not(containsString("/data/bavaria.js")));
        given().when().get("/dashboard-loader.js").then().statusCode(200)
                .body(containsString("/api/dashboard/data"))
                .body(containsString("/api/dashboard/state"));
    }
    @Test
    void seededDashboardDataCanBeRead() {
        given().when().get("/api/dashboard/data").then().statusCode(200)
                .body("cells.size()", is(96))
                .body("offices.size()", greaterThan(1000))
                .body("doctors.size()", greaterThan(1000));
    }

    @Test
    void practiceStatusCanBeChangedAndReadBack() {
        given().contentType(ContentType.JSON).body("{\"last\":\"unavailable\",\"age\":0}")
                .when().put("/api/dashboard/offices/1/status").then().statusCode(200);
        given().when().get("/api/dashboard/data").then().statusCode(200)
                .body("practiceRecords[0].last", is("unavailable"))
                .body("practiceRecords[0].age", is(0));
    }

    @Test
    void dashboardSimulationStateCanBeSavedAndRestored() throws Exception {
        given().when().get("/api/dashboard/state").then().statusCode(200)
                .body("surveys[0].title", is("Flood impact survey"));
        ObjectNode state = state();
        state.put("lang", "de");
        state.putArray("incidents").addObject().put("name", "Testlage");
        given().contentType(ContentType.JSON)
                .body(state.toString())
                .when().put("/api/dashboard/state").then().statusCode(204);
        given().when().get("/api/dashboard/state").then().statusCode(200)
                .body("lang", is("de"))
                .body("incidents[0].name", is("Testlage"));
    }

    @Test
    void resetRestoresSeededDashboardState() throws Exception {
        ObjectNode state = state();
        state.put("lang", "de");
        given().contentType(ContentType.JSON).body(state.toString())
                .when().put("/api/dashboard/state").then().statusCode(204);
        given().when().post("/api/dashboard/reset").then().statusCode(200)
                .body("lang", is("en"))
                .body("surveys[0].title", is("Flood impact survey"));
        given().when().get("/api/dashboard/state").then().statusCode(200).body("lang", is("en"));
    }

    @Test
    void simulatedReportIsVisibleAsCurrentPracticeStatus() throws Exception {
        ObjectNode state = state();
        state.put("hours", 5);
        state.putObject("overrides").putObject("1").put("last", "unavailable").put("at", 4);
        given().contentType(ContentType.JSON)
                .body(state.toString())
                .when().put("/api/dashboard/state").then().statusCode(204);
        given().when().get("/api/dashboard/data").then().statusCode(200)
                .body("practiceRecords[0].last", is("unavailable"))
                .body("practiceRecords[0].age", is(1));
        given().contentType(ContentType.JSON).body("{\"last\":\"available\",\"age\":0}")
                .when().put("/api/dashboard/offices/1/status").then().statusCode(200);
        given().when().get("/api/dashboard/data").then().statusCode(200)
                .body("practiceRecords[0].last", is("available"))
                .body("practiceRecords[0].age", is(0));
    }

    @Test
    void rejectsMalformedPracticeStatus() {
        given().contentType(ContentType.JSON).body("{\"last\":\"invented\",\"age\":0}")
                .when().put("/api/dashboard/offices/1/status").then().statusCode(400);
        given().contentType(ContentType.JSON).body("{\"last\":\"available\",\"age\":-1}")
                .when().put("/api/dashboard/offices/1/status").then().statusCode(400);
        given().contentType(ContentType.JSON).body("{\"last\":\"available\",\"age\":0}")
                .when().put("/api/dashboard/offices/999999/status").then().statusCode(404);
    }

    @Test
    void rejectsStateThatWouldBreakTheDashboard() {
        given().contentType(ContentType.JSON).body("{\"lang\":\"de\"}")
                .when().put("/api/dashboard/state").then().statusCode(400);
    }

    @Test
    void resetRestoresSeededPracticeStatus() {
        given().contentType(ContentType.JSON).body("{\"last\":\"unavailable\",\"age\":0}")
                .when().put("/api/dashboard/offices/1/status").then().statusCode(200);
        given().when().post("/api/dashboard/reset").then().statusCode(200);
        given().when().get("/api/dashboard/data").then().statusCode(200)
                .body("practiceRecords[0].last", is("available"));
    }
}
