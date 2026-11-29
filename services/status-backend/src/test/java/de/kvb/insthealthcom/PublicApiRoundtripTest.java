package de.kvb.insthealthcom;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.junit.TestProfile;
import io.restassured.http.ContentType;
import io.restassured.specification.RequestSpecification;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import static de.kvb.insthealthcom.TestRequests.staff;
import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasItems;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.notNullValue;
import static org.hamcrest.Matchers.nullValue;
import static org.junit.jupiter.api.Assertions.assertEquals;

@QuarkusTest
@TestProfile(TestSecurityProfile.class)
class PublicApiRoundtripTest {
    private record Device(String username, String practiceName, String token) {}

    private static Device createAndLogin(String suffix) {
        String username = "roundtrip-" + suffix;
        String practiceName = "Roundtrip practice " + suffix;
        String password = staff().contentType(ContentType.JSON)
                .body(Map.of("username", username, "practiceName", practiceName))
                .when().post("/api/kvb/accounts").then().statusCode(201)
                .body("username", is(username)).body("practiceName", is(practiceName))
                .body("password", notNullValue()).extract().path("password");
        String token = given().contentType(ContentType.JSON)
                .body(Map.of("username", username, "password", password, "deviceName", "Practice phone"))
                .when().post("/auth/login").then().statusCode(200)
                .body("user.id", is(username)).body("user.displayName", is(practiceName))
                .body("accessToken", notNullValue()).extract().path("accessToken");
        return new Device(username, practiceName, token);
    }

    private static RequestSpecification as(Device device) {
        return given().header("Authorization", "Bearer " + device.token());
    }

    @Test
    void staffSurveyReachesOnlyItsRecipientsAndBlockingRevokesTheDevice() {
        String run = UUID.randomUUID().toString().replace("-", "").substring(0, 20);
        Device first = createAndLogin(run + "a");
        Device second = createAndLogin(run + "b");
        Device outsider = createAndLogin(run + "c");

        String id = staff().contentType(ContentType.JSON).body(Map.of(
                        "type", "SURVEY", "title", "Can your practice operate?",
                        "body", "Please report after the flood.", "options", List.of("Open", "Closed"),
                        "recipients", List.of(first.practiceName(), second.practiceName())))
                .when().post("/api/kvb/messages").then().statusCode(201)
                .body("recipients", is(2)).body("answered", is(0)).extract().path("id");

        as(first).when().get("/api/practice/messages").then().statusCode(200)
                .body("find { it.id == '%s' }.title".formatted(id), is("Can your practice operate?"))
                .body("find { it.id == '%s' }.options".formatted(id), contains("Open", "Closed"))
                .body("find { it.id == '%s' }.answer".formatted(id), nullValue());
        as(second).when().get("/api/practice/messages").then().statusCode(200).body("id", hasItem(id));
        as(outsider).header("X-Practice-Name", first.practiceName())
                .when().get("/api/practice/messages").then().statusCode(200).body("id", not(hasItem(id)));
        as(outsider).header("X-Practice-Name", first.practiceName()).contentType(ContentType.JSON)
                .body(Map.of("answer", "Open"))
                .when().post("/api/practice/messages/" + id + "/answers").then().statusCode(404);

        as(first).contentType(ContentType.JSON).body(Map.of("answer", "Closed"))
                .when().post("/api/practice/messages/" + id + "/answers").then().statusCode(201);
        staff().when().get("/api/kvb/messages/" + id + "/answers").then().statusCode(200)
                .body("recipients", is(2)).body("answered", is(1))
                .body("counts.Closed", is(1)).body("counts.Open", is(0))
                .body("pending", contains(second.practiceName()));

        as(first).contentType(ContentType.JSON).body(Map.of("answer", "Open"))
                .when().post("/api/practice/messages/" + id + "/answers").then().statusCode(200);
        as(first).when().get("/api/practice/messages").then().statusCode(200)
                .body("find { it.id == '%s' }.answer".formatted(id), is("Open"));
        staff().when().get("/api/kvb/messages/" + id + "/answers").then().statusCode(200)
                .body("answered", is(1)).body("counts.Closed", is(0)).body("counts.Open", is(1))
                .body("answers.size()", is(1)).body("answers[0].practiceName", is(first.practiceName()))
                .body("answers[0].answer", is("Open")).body("pending", contains(second.practiceName()));

        as(second).contentType(ContentType.JSON).body(Map.of("answer", "Closed"))
                .when().post("/api/practice/messages/" + id + "/answers").then().statusCode(201);
        staff().when().get("/api/kvb/messages/" + id + "/answers").then().statusCode(200)
                .body("answered", is(2)).body("counts.Open", is(1)).body("counts.Closed", is(1))
                .body("pending.size()", is(0));

        staff().contentType(ContentType.JSON).body(Map.of("blocked", true))
                .when().post("/api/kvb/accounts/" + first.username() + "/block").then().statusCode(204);
        as(first).when().get("/auth/me").then().statusCode(401);
        as(first).when().get("/api/practice/messages").then().statusCode(401);
        as(first).contentType(ContentType.JSON).body(Map.of("answer", "Closed"))
                .when().post("/api/practice/messages/" + id + "/answers").then().statusCode(401);
        as(second).when().get("/api/practice/messages").then().statusCode(200)
                .body("find { it.id == '%s' }.answer".formatted(id), is("Closed"));
        staff().when().get("/api/kvb/messages/" + id + "/answers").then().statusCode(200)
                .body("answered", is(2)).body("counts.Open", is(1)).body("counts.Closed", is(1));
    }

    @Test
    void practiceReportsRemainScopedAndStaffCanFollowTheirLifecycle() {
        String run = UUID.randomUUID().toString().replace("-", "").substring(0, 20);
        Device first = createAndLogin(run + "a");
        Device second = createAndLogin(run + "b");

        as(first).contentType(ContentType.JSON).body(Map.of(
                        "practiceName", second.practiceName(), "status", "CLOSED", "message", "Flooded"))
                .when().post("/api/status").then().statusCode(201)
                .body("practiceName", is(first.practiceName())).body("status", is("CLOSED"));
        as(first).contentType(ContentType.JSON).body(Map.of(
                        "practiceName", first.practiceName(), "status", "LIMITED", "message", "Reopening"))
                .when().post("/api/status").then().statusCode(201);
        staff().when().get("/api/status").then().statusCode(200)
                .body("findAll { it.practiceName == '%s' }.status".formatted(first.practiceName()), hasItems("CLOSED", "LIMITED"))
                .body("findAll { it.practiceName == '%s' }.message".formatted(first.practiceName()), hasItems("Flooded", "Reopening"));

        Map<String, String> disruption = Map.of("kind", "power", "note", "No electricity", "clientId", "offline-report");
        String id = as(first).contentType(ContentType.JSON).body(disruption)
                .when().post("/api/practice/disruptions").then().statusCode(201)
                .body("practiceName", is(first.practiceName())).body("resolvedAt", nullValue()).extract().path("id");
        as(first).contentType(ContentType.JSON).body(disruption)
                .when().post("/api/practice/disruptions").then().statusCode(201).body("id", is(id));
        String secondId = as(second).contentType(ContentType.JSON).body(disruption)
                .when().post("/api/practice/disruptions").then().statusCode(201)
                .body("practiceName", is(second.practiceName())).extract().path("id");
        as(first).when().get("/api/practice/disruptions").then().statusCode(200)
                .body("id", contains(id)).body("id", not(hasItem(secondId)));
        as(second).when().post("/api/practice/disruptions/" + id + "/resolve").then().statusCode(404);
        staff().when().get("/api/kvb/disruptions").then().statusCode(200).body("id", hasItems(id, secondId));
        staff().when().post("/api/kvb/disruptions/" + id + "/resolve").then().statusCode(200)
                .body("resolvedBy", is("kvb")).body("resolvedAt", notNullValue());
        as(first).when().post("/api/practice/disruptions/" + id + "/resolve").then().statusCode(200)
                .body("resolvedBy", is("kvb"));
        as(first).when().get("/api/practice/disruptions").then().statusCode(200).body("id", not(hasItem(id)));
        as(first).queryParam("state", "resolved").when().get("/api/practice/disruptions")
                .then().statusCode(200).body("id", contains(id));
        as(second).when().get("/api/practice/disruptions").then().statusCode(200).body("id", contains(secondId));
        as(second).when().post("/api/practice/disruptions/" + secondId + "/resolve").then().statusCode(200)
                .body("resolvedBy", is("practice"));
        staff().when().get("/api/status").then().statusCode(200)
                .body("findAll { it.practiceName == '%s' }.message".formatted(first.practiceName()),
                        hasItems("Störung: Stromausfall – No electricity", "Störung behoben: Stromausfall (durch KVB)"))
                .body("findAll { it.practiceName == '%s' }.status".formatted(first.practiceName()), hasItems("LIMITED", "OPERATIONAL"));
        staff().when().get("/api/status").then().statusCode(200)
                .body("findAll { it.practiceName == '%s' }.size()".formatted(first.practiceName()), is(4));

        String noteId = as(first).contentType(ContentType.JSON).body(Map.of("text", "Need backup power"))
                .when().post("/api/practice/notes").then().statusCode(201)
                .body("practiceName", is(first.practiceName())).body("read", is(false)).extract().path("id");
        as(second).when().get("/api/practice/notes").then().statusCode(200).body("id", not(hasItem(noteId)));
        staff().when().get("/api/kvb/notes").then().statusCode(200)
                .body("find { it.id == '%s' }.text".formatted(noteId), is("Need backup power"))
                .body("find { it.id == '%s' }.read".formatted(noteId), is(false));
        staff().when().post("/api/kvb/notes/" + noteId + "/read").then().statusCode(204);
        as(first).when().get("/api/practice/notes").then().statusCode(200)
                .body("find { it.id == '%s' }.read".formatted(noteId), is(true));
        staff().when().get("/api/kvb/notes").then().statusCode(200)
                .body("find { it.id == '%s' }.read".formatted(noteId), is(true));
    }

    @Test
    void dashboardStateIsSavedAndCanBeRestoredWithoutResettingOtherData() throws Exception {
        ObjectMapper mapper = new ObjectMapper();
        ObjectNode original = (ObjectNode) mapper.readTree(
                staff().when().get("/api/dashboard/state").then().statusCode(200).extract().asString());
        ObjectNode changed = original.deepCopy();
        String language = "de".equals(original.path("lang").asText()) ? "en" : "de";
        changed.put("lang", language);
        try {
            staff().contentType(ContentType.JSON).body(changed.toString())
                    .when().put("/api/dashboard/state").then().statusCode(204);
            assertEquals(changed, mapper.readTree(
                    staff().when().get("/api/dashboard/state").then().statusCode(200).extract().asString()));
        } finally {
            staff().contentType(ContentType.JSON).body(original.toString())
                    .when().put("/api/dashboard/state").then().statusCode(204);
        }
        assertEquals(original, mapper.readTree(
                staff().when().get("/api/dashboard/state").then().statusCode(200).extract().asString()));
    }
}
