package de.kvb.insthealthcom;

import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.junit.TestProfile;
import io.restassured.http.ContentType;
import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.time.Instant;

import static io.restassured.RestAssured.given;
import static de.kvb.insthealthcom.TestRequests.staff;
import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.nullValue;

/** Online/offline periods, unanswered surveys and the per-practice timeline for the KVB. */
@QuarkusTest
@TestProfile(TestSecurityProfile.class)
class ActivityApiTest {

    /** A device token created directly, so this test does not depend on the login rate limit of other tests. */
    static String token(String user) {
        String token = Passwords.token();
        QuarkusTransaction.requiringNew().run(() -> {
            DeviceToken t = new DeviceToken();
            t.tokenHash = Passwords.sha256(token);
            t.accountId = PracticeAccount.byUsername(user).id;
            t.deviceName = "Test-iPhone";
            t.persist();
        });
        return token;
    }

    static void lastSeen(String user, Duration ago) {
        QuarkusTransaction.requiringNew().run(() -> PracticeAccount.byUsername(user).lastSeenAt = Instant.now().minus(ago));
    }

    @Test
    void offlinePeriodsRepliesAndTimeline() {
        AuthAndDisruptionsTest.account("roth", "Praxis Dr. Roth");
        AuthAndDisruptionsTest.account("nie", "Praxis Dr. Nie");
        String tok = token("roth");

        // Never signed in: offline without a "last seen".
        staff().when().get("/api/kvb/activity").then().statusCode(200)
                .body("find { it.username == 'nie' }.online", is(false)).body("find { it.username == 'nie' }.lastSeenAt", nullValue());

        // The app checks in → online.
        given().header("Authorization", "Bearer " + tok).when().get("/api/practice/messages").then().statusCode(200);
        staff().when().get("/api/kvb/activity").then().body("find { it.username == 'roth' }.online", is(true));

        // Silent for 40 minutes → offline, counted in the last 24 h.
        lastSeen("roth", Duration.ofMinutes(40));
        staff().when().get("/api/kvb/activity").then()
                .body("find { it.username == 'roth' }.online", is(false))
                .body("find { it.username == 'roth' }.offlineSinceSeconds", greaterThanOrEqualTo(2400))
                .body("find { it.username == 'roth' }.offlineSeconds24h", greaterThanOrEqualTo(2400));

        // A survey arrives while offline: no reply yet.
        String id = staff().contentType(ContentType.JSON)
                .body("{\"type\":\"SURVEY\",\"title\":\"Geöffnet?\",\"options\":[\"Ja\",\"Nein\"],\"recipients\":[\"Praxis Dr. Roth\"]}")
                .when().post("/api/kvb/messages").then().statusCode(201).extract().path("id");
        staff().when().get("/api/kvb/activity").then().body("find { it.username == 'roth' }.unanswered", is(1));

        // The app comes back: the offline period is closed and stored; then it replies.
        given().header("Authorization", "Bearer " + tok).when().get("/api/practice/messages").then().statusCode(200);
        given().header("Authorization", "Bearer " + tok).contentType(ContentType.JSON).body("{\"answer\":\"Ja\"}")
                .when().post("/api/practice/messages/" + id + "/answers").then().statusCode(201);
        staff().when().get("/api/kvb/activity").then()
                .body("find { it.username == 'roth' }.online", is(true))
                .body("find { it.username == 'roth' }.answered", is(1)).body("find { it.username == 'roth' }.unanswered", is(0));

        staff().when().get("/api/kvb/activity/roth/timeline").then().statusCode(200)
                .body("type", hasItem("offline")).body("type", hasItem("answer")).body("type", hasItem("message"))
                .body("find { it.type == 'offline' }.durationSeconds", greaterThanOrEqualTo(2400))
                .body("find { it.type == 'offline' }.ongoing", is(false));
        staff().when().get("/api/kvb/activity/unbekannt/timeline").then().statusCode(404);
    }
}
