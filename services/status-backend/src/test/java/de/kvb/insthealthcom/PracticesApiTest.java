package de.kvb.insthealthcom;

import io.quarkus.test.junit.QuarkusTest;
import org.junit.jupiter.api.Test;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.everyItem;
import static org.hamcrest.Matchers.greaterThan;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;

/** Practices and doctors are seeded once from the dashboard dataset, with the same ids and counts. */
@QuarkusTest
class PracticesApiTest {

    @Test
    void seededWithTheDashboardDataset() {
        given().when().get("/api/kvb/practices?size=1").then().statusCode(200).body("total", is(7207));
        given().when().get("/api/kvb/doctors?size=1").then().statusCode(200).body("total", is(9946));
        // Same id → same practice as on the dashboard map (app.js builds "Praxis <city> · <id>").
        given().when().get("/api/kvb/practices/1").then().statusCode(200)
                .body("name", is("Praxis Kühbach · 0001")).body("district", is("Aichach-Friedberg")).body("region", is("Schwaben"))
                .body("doctors.register", org.hamcrest.Matchers.hasItem("DEMO-1"));
        // Extra doctors are spread like in app.js: DEMO-7301 works at practice 1582.
        given().when().get("/api/kvb/doctors?q=DEMO-7301").then().body("items[0].practiceId", is(1582)).body("items[0].practiceName", org.hamcrest.Matchers.endsWith("· 1582"));
    }

    @Test
    void searchFilterAndPage() {
        given().when().get("/api/kvb/practices?q=regensburg&size=5").then().statusCode(200)
                .body("items", hasSize(5)).body("total", greaterThan(5));
        given().when().get("/api/kvb/practices?region=Oberbayern&specialty=Allgemeinmedizin&size=200").then().statusCode(200)
                .body("items.region", everyItem(is("Oberbayern"))).body("items.specialty", everyItem(is("Allgemeinmedizin")))
                .body("items.doctorCount", everyItem(greaterThan(0)));
        given().when().get("/api/kvb/doctors?q=zzzz-nichts").then().statusCode(200).body("total", is(0)).body("items", hasSize(0));
        given().when().get("/api/kvb/practices?size=500").then().statusCode(400);
        given().when().get("/api/kvb/practices/999999").then().statusCode(404);
        given().when().get("/api/kvb/practices/abc").then().statusCode(404);
    }
}
