package de.kvb.insthealthcom;

import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import org.junit.jupiter.api.Test;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.nullValue;

/** contracts/mobile-api.md: KVB sends, only addressed practices see it, one answer per practice. */
@QuarkusTest
class MessageApiTest {

    static final String HUBER = "Praxis Dr. Huber";
    static final String OTHER = "Praxis Müller & Söhne"; // non-ASCII + '&' exercise the URL-encoded header

    static String header(String name) {
        return URLEncoder.encode(name, StandardCharsets.UTF_8);
    }

    static String sendSurvey(String recipientsJson) {
        return given().contentType(ContentType.JSON)
                .body("""
                        {"type":"SURVEY","title":"Können Sie arbeiten?","body":"Hochwasser Regensburg",
                         "options":["Geöffnet","Eingeschränkt","Geschlossen"],"recipients":%s,
                         "target":{"lat":49.0134,"lon":12.1016,"radiusKm":3.5,"label":"Hochwasser – Regensburg"}}
                        """.formatted(recipientsJson))
                .when().post("/api/kvb/messages")
                .then().statusCode(201)
                .body("type", is("SURVEY"))
                .body("target.radiusKm", is(3.5f))
                .extract().path("id");
    }

    @Test
    void targetedSurveyReachesOnlyRecipientsAndCollectsOneAnswerEach() {
        String id = sendSurvey("[\"" + HUBER + "\",\"Praxis Regensburg · 0001\"]");

        given().header("X-Practice-Name", header(HUBER)).when().get("/api/practice/messages")
                .then().statusCode(200)
                .body("find { it.id == '%s' }.options".formatted(id), contains("Geöffnet", "Eingeschränkt", "Geschlossen"))
                .body("find { it.id == '%s' }.answer".formatted(id), nullValue());
        given().header("X-Practice-Name", header(OTHER)).when().get("/api/practice/messages")
                .then().statusCode(200).body("id", not(hasItem(id)));

        answer(id, HUBER, "Geschlossen").then().statusCode(201);
        answer(id, HUBER, "Eingeschränkt").then().statusCode(200); // re-answer replaces, never double-counts

        given().header("X-Practice-Name", header(HUBER)).when().get("/api/practice/messages")
                .then().body("find { it.id == '%s' }.answer".formatted(id), is("Eingeschränkt"));
        given().when().get("/api/kvb/messages/" + id + "/answers")
                .then().statusCode(200)
                .body("recipients", is(2))
                .body("answered", is(1))
                .body("counts.Eingeschränkt", is(1))
                .body("counts.Geschlossen", is(0))
                .body("pending", contains("Praxis Regensburg · 0001"));
    }

    @Test
    void practiceCannotAnswerSomeoneElsesMessageOrInventOptions() {
        String id = sendSurvey("[\"" + HUBER + "\"]");
        answer(id, OTHER, "Geöffnet").then().statusCode(404);
        answer(id, HUBER, "<script>alert(1)</script>").then().statusCode(400);
        answer("999999", HUBER, "Geöffnet").then().statusCode(404);
        answer("not-a-number", HUBER, "Geöffnet").then().statusCode(404);
    }

    @Test
    void broadcastIsVisibleToEveryPracticeButHasNoPendingList() {
        String id = given().contentType(ContentType.JSON)
                .body("{\"type\":\"INFO\",\"title\":\"Stromausfall Oberbayern\",\"body\":\"Bitte Status melden.\"}")
                .when().post("/api/kvb/messages").then().statusCode(201).extract().path("id");
        given().header("X-Practice-Name", header(OTHER)).when().get("/api/practice/messages")
                .then().statusCode(200).body("id", hasItem(id));
        given().when().get("/api/kvb/messages/" + id + "/answers")
                .then().statusCode(200).body("recipients", nullValue()).body("pending", nullValue());
        answer(id, OTHER, "Geöffnet").then().statusCode(400); // INFO cannot be answered
    }

    @Test
    void rejectsInvalidMessagesAndHeaders() {
        post("{\"type\":\"ALERT\",\"title\":\"x\"}").then().statusCode(400);
        post("{\"type\":\"SURVEY\",\"title\":\"x\",\"options\":[\"Ja\"]}").then().statusCode(400);
        post("{\"type\":\"SURVEY\",\"title\":\"x\",\"options\":[\"Ja\",\"Ja\"]}").then().statusCode(400);
        post("{\"type\":\"INFO\",\"title\":\"x\",\"options\":[\"Ja\",\"Nein\"]}").then().statusCode(400);
        post("{\"type\":\"INFO\",\"title\":\"" + "x".repeat(121) + "\"}").then().statusCode(400);
        post("{\"type\":\"INFO\",\"title\":\"x\",\"recipients\":[]}").then().statusCode(400);
        post("{\"type\":\"INFO\",\"title\":\"x\",\"target\":{\"lat\":49,\"lon\":12,\"radiusKm\":-1}}").then().statusCode(400);
        post("{\"type\":\"INFO\"}").then().statusCode(400);
        post("{\"title\":\"x\"}").then().statusCode(400);
        post("{\"type\":\"INFO\",\"title\":\"   \"}").then().statusCode(400);
        post("{\"type\":\"INFO\",\"title\":\"x\",\"recipients\":[null]}").then().statusCode(400);
        post("{\"type\":\"INFO\",\"title\":\"x\",\"target\":{\"lat\":91,\"lon\":12,\"radiusKm\":1}}").then().statusCode(400);
        post("{\"type\":\"INFO\",\"title\":\"x\",\"target\":{\"lat\":49,\"lon\":12}}").then().statusCode(400);
        post("null").then().statusCode(400);
        given().contentType(ContentType.JSON).when().post("/api/status").then().statusCode(400);
        given().when().get("/api/practice/messages").then().statusCode(400);
        given().header("X-Practice-Name", "%E0%A4%A").when().get("/api/practice/messages").then().statusCode(400);
    }

    @Test
    void statusAcceptsOnlyContractValuesAndSupportsSince() {
        given().contentType(ContentType.JSON).body("{\"practiceName\":\"" + HUBER + "\",\"status\":\"OPEN\"}")
                .when().post("/api/status").then().statusCode(400);
        given().contentType(ContentType.JSON).body("{\"practiceName\":\"" + HUBER + "\",\"status\":\"LIMITED\",\"message\":\"" + "m".repeat(256) + "\"}")
                .when().post("/api/status").then().statusCode(400);
        given().contentType(ContentType.JSON).body("{\"practiceName\":\"" + HUBER + "\",\"status\":\"CLOSED\",\"message\":\"Keller geflutet\"}")
                .when().post("/api/status").then().statusCode(201);
        given().queryParam("since", "2000-01-01T00:00:00Z").when().get("/api/status")
                .then().statusCode(200).body("practiceName", hasItem(HUBER));
        given().queryParam("since", "2999-01-01T00:00:00Z").when().get("/api/status")
                .then().statusCode(200).body("size()", is(0));
        given().queryParam("since", "").when().get("/api/status").then().statusCode(200).body("practiceName", hasItem(HUBER));
        given().queryParam("since", "yesterday").when().get("/api/status").then().statusCode(400);
    }

    @Test
    void servesSecurityHeaders() {
        given().when().get("/v2/").then().statusCode(200)
                .header("X-Content-Type-Options", "nosniff")
                .header("X-Frame-Options", "DENY");
    }

    static io.restassured.response.Response answer(String id, String practice, String answer) {
        return given().header("X-Practice-Name", header(practice)).contentType(ContentType.JSON)
                .body("{\"answer\":\"" + answer.replace("\"", "\\\"") + "\"}")
                .when().post("/api/practice/messages/" + id + "/answers");
    }

    static io.restassured.response.Response post(String json) {
        return given().contentType(ContentType.JSON).body(json).when().post("/api/kvb/messages");
    }
}
