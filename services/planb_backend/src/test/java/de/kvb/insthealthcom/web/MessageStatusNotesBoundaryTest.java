package de.kvb.insthealthcom.web;

import io.restassured.http.ContentType;
import io.restassured.specification.RequestSpecification;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

import static de.kvb.insthealthcom.web.TestRequests.staff;
import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.notNullValue;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class MessageStatusNotesBoundaryTest extends SpringApiTest {
    private record Device(String practiceName, String token) {}

    private static Device createDevice() {
        return createDevice("Boundary practice " + UUID.randomUUID().toString().replace("-", ""));
    }

    private static Device createDevice(String practiceName) {
        String suffix = UUID.randomUUID().toString().replace("-", "");
        String username = "boundary-" + suffix.substring(0, 20);
        String password = staff().contentType(ContentType.JSON)
                .body(Map.of("username", username, "practiceName", practiceName))
                .when().post("/api/kvb/accounts").then().statusCode(201)
                .body("username", is(username)).body("practiceName", is(practiceName))
                .body("password", notNullValue()).extract().path("password");
        String token = given().contentType(ContentType.JSON)
                .body(Map.of("username", username, "password", password, "deviceName", "Boundary device"))
                .when().post("/auth/login").then().statusCode(200)
                .body("accessToken", notNullValue()).extract().path("accessToken");
        return new Device(practiceName, token);
    }

    private static RequestSpecification as(Device device) {
        return given().header("Authorization", "Bearer " + device.token());
    }

    private static List<Map<String, Object>> rows(RequestSpecification request, String path) {
        return request.when().get(path).then().statusCode(200).extract().jsonPath().getList("$");
    }

    private static Map<String, Map<String, Object>> byId(List<Map<String, Object>> rows) {
        return rows.stream().collect(Collectors.toMap(row -> String.valueOf(row.get("id")), Function.identity()));
    }

    private static List<Map<String, Object>> forPractice(List<Map<String, Object>> rows, Device device) {
        return rows.stream().filter(row -> device.practiceName().equals(row.get("practiceName"))).toList();
    }

    private static String createMessage(Map<String, Object> message) {
        return staff().contentType(ContentType.JSON).body(message)
                .when().post("/api/kvb/messages").then().statusCode(201)
                .body("title", is(message.get("title"))).extract().path("id");
    }

    private static void assertRejectedMessage(Device device, Map<String, Object> message) {
        Map<String, Map<String, Object>> operatorBefore = byId(rows(staff(), "/api/kvb/messages"));
        Map<String, Map<String, Object>> practiceBefore = byId(rows(as(device), "/api/practice/messages"));
        staff().contentType(ContentType.JSON).body(message)
                .when().post("/api/kvb/messages").then().statusCode(400);
        assertEquals(operatorBefore, byId(rows(staff(), "/api/kvb/messages")));
        assertEquals(practiceBefore, byId(rows(as(device), "/api/practice/messages")));
    }

    @Test
    void surveyAndTitleBoundariesAreVisibleAndRejectedMessagesDoNotAppear() {
        Device device = createDevice();
        String title120 = "t".repeat(120);
        String option60 = "o".repeat(60);
        List<String> two = List.of(option60, "No");
        List<String> six = List.of("One", "Two", "Three", "Four", "Five", "Six");
        String twoId = createMessage(Map.of("type", "SURVEY", "title", title120, "options", two));
        String sixId = createMessage(Map.of("type", "SURVEY", "title", "Six options", "options", six));
        String infoId = createMessage(Map.of("type", "INFO", "title", "Information"));

        Map<String, Map<String, Object>> operator = byId(rows(staff(), "/api/kvb/messages"));
        Map<String, Map<String, Object>> inbox = byId(rows(as(device), "/api/practice/messages"));
        assertEquals(title120, operator.get(twoId).get("title"));
        assertEquals(two, operator.get(twoId).get("options"));
        assertEquals(title120, inbox.get(twoId).get("title"));
        assertEquals(two, inbox.get(twoId).get("options"));
        assertEquals(six, operator.get(sixId).get("options"));
        assertEquals(six, inbox.get(sixId).get("options"));
        assertEquals(List.of(), inbox.get(infoId).get("options"));

        as(device).contentType(ContentType.JSON).body(Map.of("answer", option60))
                .when().post("/api/practice/messages/" + twoId + "/answers").then().statusCode(201);
        Map<String, Map<String, Object>> answeredInbox = byId(rows(as(device), "/api/practice/messages"));
        assertEquals(option60, answeredInbox.get(twoId).get("answer"));
        Map<String, Object> answerReport = staff().when().get("/api/kvb/messages/" + twoId + "/answers")
                .then().statusCode(200).body("answered", is(1)).body("answers[0].answer", is(option60))
                .extract().jsonPath().getMap("$");
        as(device).contentType(ContentType.JSON).body(Map.of("answer", "o".repeat(61)))
                .when().post("/api/practice/messages/" + twoId + "/answers").then().statusCode(400);
        assertEquals(answeredInbox, byId(rows(as(device), "/api/practice/messages")));
        assertEquals(answerReport, staff().when().get("/api/kvb/messages/" + twoId + "/answers")
                .then().statusCode(200).extract().jsonPath().getMap("$"));

        assertRejectedMessage(device, Map.of("type", "SURVEY", "title", "Seven",
                "options", List.of("One", "Two", "Three", "Four", "Five", "Six", "Seven")));
        assertRejectedMessage(device, Map.of("type", "SURVEY", "title", "Long option", "options", List.of("o".repeat(61), "No")));
    }

    @Test
    void targetCoordinateAndRadiusBoundariesAreStoredOrRejectedWithoutMutation() {
        Device device = createDevice();
        Map<String, Object> lower = Map.of("lat", -90, "lon", -180, "radiusKm", 0.001);
        Map<String, Object> upper = Map.of("lat", 90, "lon", 180, "radiusKm", 500, "label", "l".repeat(120));
        String lowerId = createMessage(Map.of("type", "INFO", "title", "Lower target", "target", lower));
        String upperId = createMessage(Map.of("type", "INFO", "title", "Upper target", "target", upper));
        Map<String, Map<String, Object>> operator = byId(rows(staff(), "/api/kvb/messages"));
        Map<String, Map<String, Object>> inbox = byId(rows(as(device), "/api/practice/messages"));
        assertTarget(operator.get(lowerId), -90, -180, 0.001);
        assertTarget(operator.get(upperId), 90, 180, 500);
        assertEquals("l".repeat(120), ((Map<?, ?>) operator.get(upperId).get("target")).get("label"));
        assertEquals("Lower target", inbox.get(lowerId).get("title"));
        assertEquals("Upper target", inbox.get(upperId).get("title"));

        for (Map<String, Object> target : List.<Map<String, Object>>of(
                Map.of("lat", -91, "lon", 0, "radiusKm", 1),
                Map.of("lat", 0, "lon", -181, "radiusKm", 1),
                Map.of("lat", 0, "lon", 181, "radiusKm", 1),
                Map.of("lat", 0, "lon", 0, "radiusKm", 0),
                Map.of("lat", 0, "lon", 0, "radiusKm", 500.001),
                Map.of("lat", 0, "lon", 0, "radiusKm", 1, "label", "l".repeat(121)))) {
            assertRejectedMessage(device, Map.of("type", "INFO", "title", "Invalid target", "target", target));
        }
    }

    @SuppressWarnings("unchecked")
    private static void assertTarget(Map<String, Object> message, double lat, double lon, double radius) {
        Map<String, Object> target = (Map<String, Object>) message.get("target");
        assertEquals(lat, ((Number) target.get("lat")).doubleValue(), 0.000001);
        assertEquals(lon, ((Number) target.get("lon")).doubleValue(), 0.000001);
        assertEquals(radius, ((Number) target.get("radiusKm")).doubleValue(), 0.000001);
    }

    @Test
    void bodyAndRecipientLengthLimitsPreserveVisibility() {
        Device device = createDevice("p".repeat(168) + UUID.randomUUID().toString().replace("-", ""));
        String body = "b".repeat(2000);
        String id = createMessage(Map.of("type", "INFO", "title", "Long body", "body", body,
                "recipients", List.of(device.practiceName())));
        Map<String, Object> sent = byId(rows(staff(), "/api/kvb/messages")).get(id);
        Map<String, Object> received = byId(rows(as(device), "/api/practice/messages")).get(id);
        assertEquals(body, sent.get("body"));
        assertEquals(1, sent.get("recipients"));
        assertEquals(body, received.get("body"));

        assertRejectedMessage(device, Map.of("type", "INFO", "title", "Too long body", "body", "b".repeat(2001)));
        assertRejectedMessage(device, Map.of("type", "INFO", "title", "Too long recipient",
                "recipients", List.of(device.practiceName() + "x")));
    }

    @Test
    void recipientArrayLimitAllowsRepeatedNamesWithoutExtraRecipients() {
        Device device = createDevice();
        String id = createMessage(Map.of("type", "INFO", "title", "Maximum recipient entries",
                "recipients", Collections.nCopies(20000, device.practiceName())));
        assertEquals(1, byId(rows(staff(), "/api/kvb/messages")).get(id).get("recipients"));
        assertEquals("Maximum recipient entries", byId(rows(as(device), "/api/practice/messages")).get(id).get("title"));
        assertRejectedMessage(device, Map.of("type", "INFO", "title", "Too many recipient entries",
                "recipients", Collections.nCopies(20001, device.practiceName())));
    }

    @Test
    void statusMessageLimitAndPollingPreserveReports() {
        Device device = createDevice();
        String message255 = "m".repeat(255);
        Object firstId = as(device).contentType(ContentType.JSON)
                .body(Map.of("practiceName", device.practiceName(), "status", "LIMITED", "message", message255))
                .when().post("/api/status").then().statusCode(201)
                .body("practiceName", is(device.practiceName())).body("status", is("LIMITED"))
                .body("message", is(message255)).extract().path("id");
        List<Map<String, Object>> before = forPractice(rows(staff(), "/api/status"), device);
        assertEquals(message255, byId(before).get(String.valueOf(firstId)).get("message"));

        as(device).contentType(ContentType.JSON)
                .body(Map.of("practiceName", device.practiceName(), "status", "CLOSED", "message", "m".repeat(256)))
                .when().post("/api/status").then().statusCode(400);
        assertEquals(byId(before), byId(forPractice(rows(staff(), "/api/status"), device)));

        Object secondId = as(device).contentType(ContentType.JSON)
                .body(Map.of("practiceName", device.practiceName(), "status", "OPERATIONAL", "message", "Recovered"))
                .when().post("/api/status").then().statusCode(201)
                .body("practiceName", is(device.practiceName())).body("message", is("Recovered"))
                .extract().path("id");
        List<Map<String, Object>> reports = forPractice(rows(staff(), "/api/status"), device);
        assertEquals(Set.of(String.valueOf(firstId), String.valueOf(secondId)), byId(reports).keySet());
        assertPolling(device, "/api/status", "updatedAt", reports);
    }

    @Test
    void noteTextLimitAndPollingPreserveMessages() {
        Device device = createDevice();
        String text1000 = "n".repeat(1000);
        String firstId = as(device).contentType(ContentType.JSON).body(Map.of("text", text1000))
                .when().post("/api/practice/notes").then().statusCode(201)
                .body("practiceName", is(device.practiceName())).body("text", is(text1000))
                .body("read", is(false)).extract().path("id");
        List<Map<String, Object>> practiceBefore = rows(as(device), "/api/practice/notes");
        List<Map<String, Object>> operatorBefore = forPractice(rows(staff(), "/api/kvb/notes"), device);
        assertEquals(text1000, byId(practiceBefore).get(firstId).get("text"));
        assertEquals(text1000, byId(operatorBefore).get(firstId).get("text"));

        as(device).contentType(ContentType.JSON).body(Map.of("text", "n".repeat(1001)))
                .when().post("/api/practice/notes").then().statusCode(400);
        assertEquals(byId(practiceBefore), byId(rows(as(device), "/api/practice/notes")));
        assertEquals(byId(operatorBefore), byId(forPractice(rows(staff(), "/api/kvb/notes"), device)));

        String secondId = as(device).contentType(ContentType.JSON).body(Map.of("text", "Second note"))
                .when().post("/api/practice/notes").then().statusCode(201)
                .body("practiceName", is(device.practiceName())).body("text", is("Second note"))
                .extract().path("id");
        List<Map<String, Object>> notes = forPractice(rows(staff(), "/api/kvb/notes"), device);
        assertEquals(Set.of(firstId, secondId), byId(notes).keySet());
        List<Map<String, Object>> ownNotes = rows(as(device), "/api/practice/notes");
        assertEquals(byId(notes), byId(ownNotes));
        assertNewestFirst(ownNotes, "sentAt");
        assertPolling(device, "/api/kvb/notes", "sentAt", notes);
    }

    private static void assertNewestFirst(List<Map<String, Object>> rows, String timestamp) {
        for (int i = 1; i < rows.size(); i++) {
            Instant previous = Instant.parse((String) rows.get(i - 1).get(timestamp));
            Instant current = Instant.parse((String) rows.get(i).get(timestamp));
            assertFalse(previous.isBefore(current), "Expected newest first: " + rows);
        }
    }

    private static void assertPolling(Device device, String path, String timestamp, List<Map<String, Object>> all) {
        assertNewestFirst(all, timestamp);
        // Use the timestamps returned by a GET: storage may round a POST response's timestamp.
        for (Map<String, Object> boundary : all) {
            Instant since = Instant.parse((String) boundary.get(timestamp));
            List<Map<String, Object>> newer = forPractice(
                    rows(staff().queryParam("since", since.toString()), path), device);
            Set<String> expected = all.stream()
                    .filter(row -> Instant.parse((String) row.get(timestamp)).isAfter(since))
                    .map(row -> String.valueOf(row.get("id"))).collect(Collectors.toSet());
            assertEquals(expected, byId(newer).keySet());
            assertFalse(byId(newer).containsKey(String.valueOf(boundary.get("id"))));
            assertNewestFirst(newer, timestamp);
        }
        Instant beforeNewest = Instant.parse((String) all.getFirst().get(timestamp)).minusSeconds(1);
        List<Map<String, Object>> newer = forPractice(
                rows(staff().queryParam("since", beforeNewest.toString()), path), device);
        assertTrue(byId(newer).containsKey(String.valueOf(all.getFirst().get("id"))));
        assertNewestFirst(newer, timestamp);
    }
}
