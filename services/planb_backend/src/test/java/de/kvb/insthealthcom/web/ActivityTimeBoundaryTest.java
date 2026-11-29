package de.kvb.insthealthcom.web;

import io.restassured.http.ContentType;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.Map;
import java.util.concurrent.atomic.AtomicReference;

import static de.kvb.insthealthcom.web.TestRequests.staff;
import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.nullValue;

@Import(ActivityTimeBoundaryTest.ControlledTime.class)
class ActivityTimeBoundaryTest extends SpringApiTest {
    private static final Instant START = Instant.parse("2030-01-01T00:00:00Z");
    private static final String USERNAME = "time-boundary";
    private static final String PASSWORD = "time-boundary-password";

    @Autowired MutableClock clock;

    @BeforeEach
    void resetClock() {
        clock.set(START);
    }

    @Test
    void threeMinuteThresholdAndReturnOnlineAreReportedThroughHttp() {
        createAccount();
        staff().get("/api/kvb/activity").then().statusCode(200)
                .body("find { it.username == 'time-boundary' }.online", is(false))
                .body("find { it.username == 'time-boundary' }.lastSeenAt", nullValue())
                .body("find { it.username == 'time-boundary' }.offlineSeconds24h", is(0));
        String token = login();
        clock.set(START.plusSeconds(179));
        assertActivity(true, 0);
        clock.set(START.plusSeconds(180));
        assertActivity(true, 0);
        clock.set(START.plusSeconds(180).plusNanos(1));
        assertActivity(false, 180);
        staff().get("/api/kvb/activity/time-boundary/timeline").then().statusCode(200)
                .body("find { it.type == 'offline' }.ongoing", is(true))
                .body("find { it.type == 'offline' }.durationSeconds", is(180));

        clock.set(START.plusSeconds(181));
        given().header("Authorization", "Bearer " + token).get("/auth/me").then().statusCode(200);
        assertActivity(true, 181);
        staff().get("/api/kvb/activity/time-boundary/timeline").then().statusCode(200)
                .body("find { it.type == 'offline' }.ongoing", is(false))
                .body("find { it.type == 'offline' }.durationSeconds", is(181));
    }

    @Test
    void offlineTimeClipsClosedAndOngoingPeriodsAtThe24HourBoundary() {
        createAccount();
        String token = login();
        clock.set(START.plusSeconds(600));
        given().header("Authorization", "Bearer " + token).get("/auth/me").then().statusCode(200);
        assertActivity(true, 600);
        clock.set(START.plusSeconds(660));
        given().header("Authorization", "Bearer " + token).get("/auth/me").then().statusCode(200);
        assertActivity(true, 600);

        clock.set(START.plusSeconds(86_399));
        assertActivity(false, 86_339);
        clock.set(START.plusSeconds(86_400));
        assertActivity(false, 86_340);
        clock.set(START.plusSeconds(86_700));
        assertActivity(false, 86_340);
        clock.set(START.plusSeconds(87_000));
        assertActivity(false, 86_340);
        clock.set(START.plusSeconds(87_060));
        assertActivity(false, 86_400);
    }

    private static void createAccount() {
        staff().contentType(ContentType.JSON)
                .body(Map.of("username", USERNAME, "practiceName", "Time Boundary Practice", "password", PASSWORD))
                .post("/api/kvb/accounts").then().statusCode(201);
    }

    private static String login() {
        return given().contentType(ContentType.JSON).body(Map.of("username", USERNAME, "password", PASSWORD))
                .post("/auth/login").then().statusCode(200).extract().path("accessToken");
    }

    private static void assertActivity(boolean online, int offlineSeconds) {
        staff().get("/api/kvb/activity").then().statusCode(200)
                .body("find { it.username == 'time-boundary' }.online", is(online))
                .body("find { it.username == 'time-boundary' }.offlineSeconds24h", is(offlineSeconds));
    }

    @TestConfiguration(proxyBeanMethods = false)
    static class ControlledTime {
        @Bean @Primary MutableClock controlledClock() {
            return new MutableClock(new AtomicReference<>(START), ZoneOffset.UTC);
        }
    }

    static final class MutableClock extends Clock {
        private final AtomicReference<Instant> current;
        private final ZoneId zone;

        MutableClock(AtomicReference<Instant> current, ZoneId zone) {
            this.current = current;
            this.zone = zone;
        }
        void set(Instant instant) { current.set(instant); }
        @Override public ZoneId getZone() { return zone; }
        @Override public Clock withZone(ZoneId zone) { return new MutableClock(current, zone); }
        @Override public Instant instant() { return current.get(); }
    }
}
