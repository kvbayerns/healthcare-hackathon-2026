package de.kvb.insthealthcom.web;

import io.restassured.http.ContentType;
import io.restassured.specification.RequestSpecification;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.node.ObjectNode;

import java.time.Instant;
import java.util.List;
import java.util.Map;

import static de.kvb.insthealthcom.web.TestRequests.staff;
import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.notNullValue;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class ReportingDashboardBoundaryTest extends SpringApiTest {
    private static final ObjectMapper MAPPER = new ObjectMapper();
    private static final String PRACTICE = "Boundary Practice";

    private static String login(String username, String practice) {
        String password = staff().contentType(ContentType.JSON)
                .body(Map.of("username", username, "practiceName", practice))
                .when().post("/api/kvb/accounts").then().statusCode(201)
                .extract().path("password");
        return given().contentType(ContentType.JSON)
                .body(Map.of("username", username, "password", password))
                .when().post("/auth/login").then().statusCode(200)
                .extract().path("accessToken");
    }

    private static RequestSpecification device(String token) {
        return given().header("Authorization", "Bearer " + token);
    }

    @Test
    void disruptionLimitsAcceptTheirMaximumAndRejectLongerReportsWithoutSideEffects() {
        String token = login("disruption-bounds", PRACTICE);
        String note = "n".repeat(200);
        String clientId = "i".repeat(80);
        device(token).contentType(ContentType.JSON)
                .body(Map.of("kind", "power", "note", note, "clientId", clientId))
                .when().post("/api/practice/disruptions").then().statusCode(201)
                .body("note", is(note)).body("id", notNullValue());

        device(token).contentType(ContentType.JSON)
                .body(Map.of("kind", "power", "note", "n".repeat(201), "clientId", "too-long-note"))
                .when().post("/api/practice/disruptions").then().statusCode(400);
        device(token).contentType(ContentType.JSON)
                .body(Map.of("kind", "power", "clientId", "i".repeat(81)))
                .when().post("/api/practice/disruptions").then().statusCode(400);

        device(token).when().get("/api/practice/disruptions?state=all")
                .then().statusCode(200).body("size()", is(1));
        staff().when().get("/api/status").then().statusCode(200)
                .body("findAll { it.practiceName == 'Boundary Practice' }.size()", is(1));
    }

    @Test
    void disruptionRetriesAndResolutionsDoNotAddStatusChangesAndOtherPracticesCannotResolve() {
        String first = login("disruption-owner", PRACTICE);
        String other = login("disruption-other", "Another Practice");
        Map<String, String> report = Map.of("kind", "flood", "note", "Cellar", "clientId", "offline-retry");
        String id = device(first).contentType(ContentType.JSON).body(report)
                .when().post("/api/practice/disruptions").then().statusCode(201).extract().path("id");
        device(first).contentType(ContentType.JSON).body(report)
                .when().post("/api/practice/disruptions").then().statusCode(201).body("id", is(id));
        staff().when().get("/api/status").then().statusCode(200)
                .body("findAll { it.practiceName == 'Boundary Practice' }.size()", is(1));

        device(other).when().post("/api/practice/disruptions/" + id + "/resolve").then().statusCode(404);
        device(first).when().post("/api/practice/disruptions/not-an-id/resolve").then().statusCode(404);
        staff().when().post("/api/kvb/disruptions/not-an-id/resolve").then().statusCode(404);
        device(first).when().post("/api/practice/disruptions/" + id + "/resolve")
                .then().statusCode(200).body("resolvedBy", is("practice"));
        staff().when().post("/api/kvb/disruptions/" + id + "/resolve")
                .then().statusCode(200).body("resolvedBy", is("practice"));
        staff().when().get("/api/status").then().statusCode(200)
                .body("findAll { it.practiceName == 'Boundary Practice' }.size()", is(2));
        device(first).when().get("/api/practice/disruptions?state=open")
                .then().statusCode(200).body("size()", is(0));
        device(first).when().get("/api/practice/disruptions?state=resolved")
                .then().statusCode(200).body("size()", is(1));
    }

    @Test
    void incompleteOrWronglyTypedDashboardStateNeverReplacesTheSavedState() {
        ObjectNode saved = (ObjectNode) MAPPER.readTree(staff().when().get("/api/dashboard/state")
                .then().statusCode(200).extract().asString());
        saved.put("lang", "en");
        staff().contentType(ContentType.JSON).body(saved.toString())
                .when().put("/api/dashboard/state").then().statusCode(204);
        assertEquals(saved, readDashboardState());

        for (String field : List.of("requests", "surveys", "reports", "messages", "history",
                "addedOffices", "addedDoctors", "linkedDoctors", "overrides", "hours", "threshold", "lang")) {
            for (String invalid : List.of("missing", "null", "wrong type")) {
                ObjectNode candidate = saved.deepCopy();
                switch (invalid) {
                    case "missing" -> candidate.remove(field);
                    case "null" -> candidate.putNull(field);
                    default -> {
                        if (field.equals("lang")) candidate.put(field, 3);
                        else candidate.put(field, "invalid");
                    }
                }
                staff().contentType(ContentType.JSON).body(candidate.toString())
                        .when().put("/api/dashboard/state").then().statusCode(400);
                assertEquals(saved, readDashboardState(), field + " (" + invalid + ") changed saved state");
            }
        }
    }

    @Test
    void officeStatusRejectsMissingOrNullAgeWithoutChangingTheOffice() {
        Map<String, Object> before = staff().when().get("/api/dashboard/data")
                .then().statusCode(200).extract().jsonPath().getMap("practiceRecords[0]");
        Object id = before.get("id");
        for (String body : List.of("{\"last\":\"available\"}", "{\"last\":\"available\",\"age\":null}")) {
            staff().contentType(ContentType.JSON).body(body)
                    .when().put("/api/dashboard/offices/" + id + "/status").then().statusCode(400);
            Map<String, Object> after = staff().when().get("/api/dashboard/data")
                    .then().statusCode(200).extract().jsonPath().getMap("practiceRecords[0]");
            assertEquals(before, after);
        }
        staff().contentType(ContentType.JSON).body("{\"last\":null,\"age\":0}")
                .when().put("/api/dashboard/offices/" + id + "/status")
                .then().statusCode(200).body("age", is(0));
    }

    @Test
    void activityTimelineIncludesPublicEventsNewestFirst() {
        String token = login("timeline-order", PRACTICE);
        device(token).contentType(ContentType.JSON)
                .body(Map.of("practiceName", PRACTICE, "status", "LIMITED", "message", "Status event"))
                .when().post("/api/status").then().statusCode(201);
        device(token).contentType(ContentType.JSON).body(Map.of("text", "Note event"))
                .when().post("/api/practice/notes").then().statusCode(201);
        device(token).contentType(ContentType.JSON).body(Map.of("kind", "power"))
                .when().post("/api/practice/disruptions").then().statusCode(201);

        var timeline = staff().when().get("/api/kvb/activity/timeline-order/timeline")
                .then().statusCode(200).extract().jsonPath();
        List<String> types = timeline.getList("type");
        assertTrue(types.containsAll(List.of("account", "login", "status", "note", "disruption")));
        List<String> times = timeline.getList("at");
        for (int i = 1; i < times.size(); i++) {
            assertFalse(Instant.parse(times.get(i - 1)).isBefore(Instant.parse(times.get(i))),
                    "Timeline must be newest first: " + times);
        }
    }

    private static ObjectNode readDashboardState() {
        return (ObjectNode) MAPPER.readTree(staff().when().get("/api/dashboard/state")
                .then().statusCode(200).extract().asString());
    }
}
