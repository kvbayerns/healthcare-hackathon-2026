package de.kvb.insthealthcom;

import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.junit.TestProfile;
import io.restassured.http.ContentType;
import org.junit.jupiter.api.Test;

import static io.restassured.RestAssured.given;
import static de.kvb.insthealthcom.TestRequests.staff;
import static de.kvb.insthealthcom.TestRequests.practice;
import static org.hamcrest.Matchers.everyItem;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.is;

/** Practice → KVB messages: the practice sends, sees only its own, the KVB sees all and marks them read. */
@QuarkusTest
@TestProfile(TestSecurityProfile.class)
class NotesApiTest {

    static final String HUBER = "Praxis Dr. Huber";

    @Test
    void practiceSendsAndKvbReadsAndMarksRead() {
        String id = practice(HUBER).contentType(ContentType.JSON)
                .body("{\"text\":\"Wir brauchen Verbandsmaterial.\"}")
                .when().post("/api/practice/notes")
                .then().statusCode(201).body("practiceName", is("Praxis Dr. Huber")).body("read", is(false))
                .extract().path("id");
        practice("Praxis Andere").contentType(ContentType.JSON).body("{\"text\":\"Andere Praxis\"}")
                .when().post("/api/practice/notes").then().statusCode(201);

        practice(HUBER).when().get("/api/practice/notes")
                .then().statusCode(200).body("practiceName", everyItem(is("Praxis Dr. Huber")));
        staff().when().get("/api/kvb/notes").then().statusCode(200).body("id", hasItem(id));

        staff().when().post("/api/kvb/notes/" + id + "/read").then().statusCode(204);
        staff().when().get("/api/kvb/notes").then().body("find { it.id == '%s' }.read".formatted(id), is(true));
        staff().when().post("/api/kvb/notes/999999/read").then().statusCode(404);
    }

    @Test
    void rejectsInvalidInput() {
        given().contentType(ContentType.JSON).body("{\"text\":\"x\"}").when().post("/api/practice/notes").then().statusCode(401);
        practice(HUBER).contentType(ContentType.JSON).body("{\"text\":\"\"}")
                .when().post("/api/practice/notes").then().statusCode(400);
        practice(HUBER).contentType(ContentType.JSON).body("{\"text\":\"" + "x".repeat(1001) + "\"}")
                .when().post("/api/practice/notes").then().statusCode(400);
        staff().queryParam("since", "gestern").when().get("/api/kvb/notes").then().statusCode(400);
        staff().queryParam("since", "2999-01-01T00:00:00Z").when().get("/api/kvb/notes").then().statusCode(200).body("size()", is(0));
    }
}
