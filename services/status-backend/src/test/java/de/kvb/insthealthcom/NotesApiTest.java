package de.kvb.insthealthcom;

import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import org.junit.jupiter.api.Test;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.everyItem;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.is;

/** Practice → KVB messages: the practice sends, sees only its own, the KVB sees all and marks them read. */
@QuarkusTest
class NotesApiTest {

    static final String HUBER = "Praxis%20Dr.%20Huber";

    @Test
    void practiceSendsAndKvbReadsAndMarksRead() {
        String id = given().header("X-Practice-Name", HUBER).contentType(ContentType.JSON)
                .body("{\"text\":\"Wir brauchen Verbandsmaterial.\"}")
                .when().post("/api/practice/notes")
                .then().statusCode(201).body("practiceName", is("Praxis Dr. Huber")).body("read", is(false))
                .extract().path("id");
        given().header("X-Practice-Name", "Praxis%20Andere").contentType(ContentType.JSON).body("{\"text\":\"Andere Praxis\"}")
                .when().post("/api/practice/notes").then().statusCode(201);

        given().header("X-Practice-Name", HUBER).when().get("/api/practice/notes")
                .then().statusCode(200).body("practiceName", everyItem(is("Praxis Dr. Huber")));
        given().when().get("/api/kvb/notes").then().statusCode(200).body("id", hasItem(id));

        given().when().post("/api/kvb/notes/" + id + "/read").then().statusCode(204);
        given().when().get("/api/kvb/notes").then().body("find { it.id == '%s' }.read".formatted(id), is(true));
        given().when().post("/api/kvb/notes/999999/read").then().statusCode(404);
    }

    @Test
    void rejectsInvalidInput() {
        given().contentType(ContentType.JSON).body("{\"text\":\"x\"}").when().post("/api/practice/notes").then().statusCode(400);
        given().header("X-Practice-Name", HUBER).contentType(ContentType.JSON).body("{\"text\":\"\"}")
                .when().post("/api/practice/notes").then().statusCode(400);
        given().header("X-Practice-Name", HUBER).contentType(ContentType.JSON).body("{\"text\":\"" + "x".repeat(1001) + "\"}")
                .when().post("/api/practice/notes").then().statusCode(400);
        given().queryParam("since", "gestern").when().get("/api/kvb/notes").then().statusCode(400);
        given().queryParam("since", "2999-01-01T00:00:00Z").when().get("/api/kvb/notes").then().statusCode(200).body("size()", is(0));
    }
}
