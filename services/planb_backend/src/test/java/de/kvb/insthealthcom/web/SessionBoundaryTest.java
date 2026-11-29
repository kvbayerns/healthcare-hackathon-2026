package de.kvb.insthealthcom.web;

import io.restassured.http.ContentType;
import org.junit.jupiter.api.Test;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.TestPropertySource;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

import java.util.Map;

import static de.kvb.insthealthcom.web.TestRequests.staff;
import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.notNullValue;

@Testcontainers
@ActiveProfiles(value = "prod", inheritProfiles = false)
@TestPropertySource(properties = {
        "spring.datasource.url=jdbc:postgresql://unconfigured.invalid/unused",
        "spring.datasource.username=unused", "spring.datasource.password=unused",
        "insthealthcom.demo.allow-short-passwords=false"
})
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_CLASS)
class SessionBoundaryTest extends SpringApiTest {
    @Container
    static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer("postgres:19-alpine");

    @DynamicPropertySource
    static void postgres(DynamicPropertyRegistry properties) {
        properties.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        properties.add("spring.datasource.username", POSTGRES::getUsername);
        properties.add("spring.datasource.password", POSTGRES::getPassword);
    }

    @Test
    void logoutRevokesOnlyTheCallingDevice() {
        create("logout-user", "Logout Practice", "password-123", 201);
        String phone = login("logout-user", "password-123", "phone");
        String tablet = login("logout-user", "password-123", "tablet");

        bearer(phone).post("/auth/logout").then().statusCode(204);
        bearer(phone).get("/auth/me").then().statusCode(401);
        bearer(tablet).get("/auth/me").then().statusCode(200)
                .body("id", is("logout-user")).body("displayName", is("Logout Practice"));
    }

    @Test
    void unblockingDoesNotRestorePreviouslyRevokedDeviceTokens() {
        create("blocked-user", "Blocked Practice", "password-123", 201);
        String phone = login("blocked-user", "password-123", "phone");
        String tablet = login("blocked-user", "password-123", "tablet");

        block("blocked-user", true);
        bearer(phone).get("/auth/me").then().statusCode(401);
        bearer(tablet).get("/auth/me").then().statusCode(401);
        block("blocked-user", false);
        bearer(phone).get("/auth/me").then().statusCode(401);
        bearer(tablet).get("/auth/me").then().statusCode(401);
        String replacement = login("blocked-user", "password-123", "replacement");
        bearer(replacement).get("/auth/me").then().statusCode(200).body("id", is("blocked-user"));
    }

    @Test
    void passwordReissueRejectsOldPasswordWithoutEndingExistingSessions() {
        create("reissue-user", "Reissue Practice", "old-password-123", 201);
        String phone = login("reissue-user", "old-password-123", "phone");
        String tablet = login("reissue-user", "old-password-123", "tablet");

        create("reissue-user", "Reissue Practice", "new-password-123", 201);
        loginRequest("reissue-user", "old-password-123", "new device").post("/auth/login")
                .then().statusCode(401);
        bearer(phone).get("/auth/me").then().statusCode(200).body("id", is("reissue-user"));
        bearer(tablet).get("/auth/me").then().statusCode(200).body("id", is("reissue-user"));
        String replacement = login("reissue-user", "new-password-123", "replacement");
        bearer(replacement).get("/auth/me").then().statusCode(200).body("id", is("reissue-user"));
    }

    @Test
    void successfulLoginClearsFailuresForTheRealClientAddress() {
        create("throttle-user", "Throttle Practice", "password-123", 201);
        for (int i = 0; i < 4; i++) {
            loginRequest("throttle-user", "wrong-password", "phone").post("/auth/login").then().statusCode(401);
        }
        login("throttle-user", "password-123", "phone");
        for (int i = 0; i < 5; i++) {
            loginRequest("throttle-user", "wrong-password", "phone").post("/auth/login").then().statusCode(401);
        }
        loginRequest("throttle-user", "password-123", "phone").post("/auth/login").then().statusCode(429);
    }

    @Test
    void loginDeviceNameAccepts80CharactersAndRejects81WithoutCreatingADevice() {
        create("device-name", "Device Name Practice", "password-123", 201);
        String token = login("device-name", "password-123", "d".repeat(80));
        bearer(token).get("/auth/me").then().statusCode(200).body("id", is("device-name"));
        staff().get("/api/kvb/accounts").then().statusCode(200)
                .body("find { it.username == 'device-name' }.devices", is(1));
        loginRequest("device-name", "password-123", "d".repeat(81)).post("/auth/login")
                .then().statusCode(400);
        staff().get("/api/kvb/accounts").then().statusCode(200)
                .body("find { it.username == 'device-name' }.devices", is(1));
        bearer(token).get("/auth/me").then().statusCode(200).body("id", is("device-name"));
    }

    @Test
    void accountFieldLengthsAreEnforcedAtBothBoundaries() {
        create("ab", "Short Username", "password-123", 400);
        create("abc", "Minimum Username", "password-123", 201);
        create("u".repeat(40), "Maximum Username", "password-123", 201);
        create("v".repeat(41), "Long Username", "password-123", 400);
        create("name-200", "n".repeat(200), "password-123", 201);
        create("name-201", "n".repeat(201), "password-123", 400);
        create("password-9", "Password Practice", "p".repeat(9), 400);
        create("password-10", "Password Practice", "p".repeat(10), 201);
        create("password-200", "Password Practice", "p".repeat(200), 201);
        create("password-201", "Password Practice", "p".repeat(201), 400);

        staff().get("/api/kvb/accounts").then().statusCode(200)
                .body("username", not(hasItem("ab")))
                .body("username", not(hasItem("v".repeat(41))))
                .body("username", hasItem("abc"))
                .body("username", hasItem("u".repeat(40)))
                .body("username", hasItem("name-200"))
                .body("username", hasItem("password-10"))
                .body("username", hasItem("password-200"))
                .body("username", not(hasItem("name-201")))
                .body("username", not(hasItem("password-9")))
                .body("username", not(hasItem("password-201")));
        login("password-10", "p".repeat(10), "minimum");
        login("password-200", "p".repeat(200), "maximum");
    }

    private static void create(String username, String practice, String password, int status) {
        var response = staff().contentType(ContentType.JSON)
                .body(Map.of("username", username, "practiceName", practice, "password", password))
                .post("/api/kvb/accounts").then().statusCode(status);
        if (status == 201) {
            response.body("username", is(username)).body("practiceName", is(practice)).body("password", is(password));
        }
    }

    private static void block(String username, boolean blocked) {
        staff().contentType(ContentType.JSON).body(Map.of("blocked", blocked))
                .post("/api/kvb/accounts/{username}/block", username).then().statusCode(204);
    }

    private static io.restassured.specification.RequestSpecification loginRequest(String username, String password, String device) {
        return given().contentType(ContentType.JSON)
                .body(Map.of("username", username, "password", password, "deviceName", device));
    }

    private static String login(String username, String password, String device) {
        return loginRequest(username, password, device).post("/auth/login").then().statusCode(200)
                .body("user.id", is(username)).body("accessToken", notNullValue()).extract().path("accessToken");
    }

    private static io.restassured.specification.RequestSpecification bearer(String token) {
        return given().header("Authorization", "Bearer " + token);
    }
}
