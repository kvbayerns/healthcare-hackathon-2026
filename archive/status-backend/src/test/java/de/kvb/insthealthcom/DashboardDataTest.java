package de.kvb.insthealthcom;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.junit.TestProfile;
import io.restassured.http.ContentType;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;

import static de.kvb.insthealthcom.TestRequests.staff;
import static org.hamcrest.Matchers.greaterThan;
import static org.hamcrest.Matchers.is;

@QuarkusTest
@TestProfile(TestSecurityProfile.class)
class DashboardDataTest {
    @Inject EntityManager em;

    private ObjectNode state() throws Exception {
        return (ObjectNode) new ObjectMapper().readTree(staff().when().get("/api/dashboard/state").asString());
    }

    @Test
    void seededDashboardDataCanBeRead() {
        staff().when().get("/api/dashboard/data").then().statusCode(200)
                .body("cells.size()", is(96))
                .body("offices.size()", greaterThan(1000))
                .body("mode.demo", is(true))
                .body("mode.switchUrl", org.hamcrest.Matchers.nullValue())
                .body("doctors.size()", greaterThan(1000));
    }

    @Test
    void practiceStatusCanBeChangedAndReadBack() {
        staff().contentType(ContentType.JSON).body("{\"last\":\"unavailable\",\"age\":0}")
                .when().put("/api/dashboard/offices/1/status").then().statusCode(200);
        staff().when().get("/api/dashboard/data").then().statusCode(200)
                .body("practiceRecords[0].last", is("unavailable"))
                .body("practiceRecords[0].age", is(0));
    }

    @Test
    void dashboardSimulationStateCanBeSavedAndRestored() throws Exception {
        staff().when().get("/api/dashboard/state").then().statusCode(200)
                .body("surveys[0].title", is("Flood impact survey"));
        ObjectNode state = state();
        state.put("lang", "de");
        state.putArray("incidents").addObject().put("name", "Testlage");
        staff().contentType(ContentType.JSON)
                .body(state.toString())
                .when().put("/api/dashboard/state").then().statusCode(204);
        staff().when().get("/api/dashboard/state").then().statusCode(200)
                .body("lang", is("de"))
                .body("incidents[0].name", is("Testlage"));
    }
    @Test
    void emptyRequestsCanBeSavedReadAndReset() throws Exception {
        ObjectNode original = state();
        ObjectNode empty = original.deepCopy();
        empty.putArray("requests");
        String initial = QuarkusTransaction.requiringNew().call(() -> em.find(DashboardState.class, 1L).initialData);
        var changedOffices = QuarkusTransaction.requiringNew().call(() -> em.createQuery(
                "select o.id, o.last, o.age from DashboardOffice o where o.last <> o.initialLast " +
                "or (o.last is null and o.initialLast is not null) or (o.last is not null and o.initialLast is null) " +
                "or o.age <> o.initialAge", Object[].class).getResultList());
        try {
            QuarkusTransaction.requiringNew().run(() -> em.find(DashboardState.class, 1L).initialData = empty.toString());
            staff().contentType(ContentType.JSON).body(empty.toString())
                    .when().put("/api/dashboard/state").then().statusCode(204);
            staff().when().get("/api/dashboard/state").then().statusCode(200).body("requests.size()", is(0));
            ObjectNode reset = (ObjectNode) new ObjectMapper().readTree(
                    staff().when().post("/api/dashboard/reset").then().statusCode(200).extract().asString());
            org.junit.jupiter.api.Assertions.assertTrue(reset.path("requests").isEmpty());
            org.junit.jupiter.api.Assertions.assertEquals(reset, state());
        } finally {
            QuarkusTransaction.requiringNew().run(() -> {
                em.find(DashboardState.class, 1L).initialData = initial;
                for (Object[] office : changedOffices) {
                    DashboardOffice row = em.find(DashboardOffice.class, office[0]);
                    row.last = (String) office[1];
                    row.age = (Integer) office[2];
                }
            });
            staff().contentType(ContentType.JSON).body(original.toString())
                    .when().put("/api/dashboard/state").then().statusCode(204);
        }
    }


    @Test
    void resetRestoresSeededDashboardState() throws Exception {
        ObjectNode state = state();
        state.put("lang", "de");
        staff().contentType(ContentType.JSON).body(state.toString())
                .when().put("/api/dashboard/state").then().statusCode(204);
        staff().when().post("/api/dashboard/reset").then().statusCode(200)
                .body("lang", is("en"))
                .body("surveys[0].title", is("Flood impact survey"));
        staff().when().get("/api/dashboard/state").then().statusCode(200).body("lang", is("en"));
    }

    @Test
    void simulatedReportIsVisibleAsCurrentPracticeStatus() throws Exception {
        ObjectNode state = state();
        state.put("hours", 5);
        state.putObject("overrides").putObject("1").put("last", "unavailable").put("at", 4);
        staff().contentType(ContentType.JSON)
                .body(state.toString())
                .when().put("/api/dashboard/state").then().statusCode(204);
        staff().when().get("/api/dashboard/data").then().statusCode(200)
                .body("practiceRecords[0].last", is("unavailable"))
                .body("practiceRecords[0].age", is(1));
        staff().contentType(ContentType.JSON).body("{\"last\":\"available\",\"age\":0}")
                .when().put("/api/dashboard/offices/1/status").then().statusCode(200);
        staff().when().get("/api/dashboard/data").then().statusCode(200)
                .body("practiceRecords[0].last", is("available"))
                .body("practiceRecords[0].age", is(0));
    }

    @Test
    void rejectsMalformedPracticeStatus() {
        staff().contentType(ContentType.JSON).body("{\"last\":\"invented\",\"age\":0}")
                .when().put("/api/dashboard/offices/1/status").then().statusCode(400);
        staff().contentType(ContentType.JSON).body("{\"last\":\"available\",\"age\":-1}")
                .when().put("/api/dashboard/offices/1/status").then().statusCode(400);
        staff().contentType(ContentType.JSON).body("{\"last\":\"available\",\"age\":0}")
                .when().put("/api/dashboard/offices/999999/status").then().statusCode(404);
    }

    @Test
    void rejectsStateThatWouldBreakTheDashboard() {
        staff().contentType(ContentType.JSON).body("{\"lang\":\"de\"}")
                .when().put("/api/dashboard/state").then().statusCode(400);
    }

    @Test
    void resetRestoresSeededPracticeStatus() {
        staff().contentType(ContentType.JSON).body("{\"last\":\"unavailable\",\"age\":0}")
                .when().put("/api/dashboard/offices/1/status").then().statusCode(200);
        staff().when().post("/api/dashboard/reset").then().statusCode(200);
        staff().when().get("/api/dashboard/data").then().statusCode(200)
                .body("practiceRecords[0].last", is("available"));
    }
}
