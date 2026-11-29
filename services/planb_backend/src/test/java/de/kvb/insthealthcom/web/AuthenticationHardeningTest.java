package de.kvb.insthealthcom.web;

import de.kvb.insthealthcom.model.PracticeAccount;

import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.AppenderBase;
import io.restassured.http.ContentType;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.util.Base64;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CopyOnWriteArrayList;
import org.slf4j.LoggerFactory;

import static de.kvb.insthealthcom.web.TestRequests.staff;
import static io.restassured.RestAssured.given;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class AuthenticationHardeningTest extends SpringApiTest {
    @BeforeEach
    @AfterEach
    void clearLoginThrottle() {
        AuthResource.FAILS.clear();
    }

    @Test
    void oldPasswordUpgradesOnlyAfterSuccessfulLoginAndKeepsSessions() throws GeneralSecurityException {
        String username = username();
        String password = staff().contentType(ContentType.JSON)
                .body("{\"username\":\"%s\",\"practiceName\":\"Migration Practice\"}".formatted(username))
                .when().post("/api/kvb/accounts").then().statusCode(201).extract().path("password");
        assertTrue(hashOf(username).startsWith("pbkdf2$600000$"));
        String existingToken = login(username, password);

        String oldHash = hashAt(password, 210_000);
        inTransaction(() -> account(username).passwordHash = oldHash);
        loginRequest(username, "wrong-password").when().post("/auth/login").then().statusCode(401);
        assertEquals(oldHash, hashOf(username));

        String newToken = login(username, password);
        String upgradedHash = hashOf(username);
        assertNotEquals(oldHash, upgradedHash);
        assertTrue(upgradedHash.startsWith("pbkdf2$600000$"));
        assertTrue(Passwords.matches(password, upgradedHash));
        for (String token : List.of(existingToken, newToken)) {
            given().header("Authorization", "Bearer " + token).when().get("/auth/me").then().statusCode(200);
        }
        login(username, password);
        assertEquals(upgradedHash, hashOf(username));
    }

    @Test
    void blockedAccountDoesNotUpgrade() throws GeneralSecurityException {
        String username = username();
        String password = "blocked-password";
        String oldHash = hashAt(password, 210_000);
        createAccount(username, oldHash);
        staff().contentType(ContentType.JSON).body("{\"blocked\":true}")
                .when().post("/api/kvb/accounts/" + username + "/block").then().statusCode(204);
        loginRequest(username, password).when().post("/auth/login").then().statusCode(401);
        assertEquals(oldHash, hashOf(username));
        staff().contentType(ContentType.JSON).body("{\"blocked\":false}")
                .when().post("/api/kvb/accounts/" + username + "/block").then().statusCode(204);
        login(username, password);
        assertTrue(hashOf(username).startsWith("pbkdf2$600000$"));
    }

    @Test
    void strongerPasswordHashIsNotDowngraded() throws GeneralSecurityException {
        String username = username();
        String password = "stronger-password";
        String strongHash = hashAt(password, 700_000);
        createAccount(username, strongHash);
        String token = login(username, password);
        assertEquals(strongHash, hashOf(username));
        given().header("Authorization", "Bearer " + token).when().get("/auth/me").then().statusCode(200);
    }

    @Test
    void authenticationRejectionsAndThrottlingEmitOnlyFixedMessages() {
        Logger authLogger = (Logger) LoggerFactory.getLogger(AuthResource.class);
        Logger filterLogger = (Logger) LoggerFactory.getLogger(PracticeAuthFilter.class);
        List<String> messages = new CopyOnWriteArrayList<>();
        AppenderBase<ILoggingEvent> capture = new AppenderBase<>() {
            @Override
            protected void append(ILoggingEvent event) {
                messages.add(event.getFormattedMessage());
            }
        };
        capture.start();
        authLogger.addAppender(capture);
        filterLogger.addAppender(capture);
        try {
            for (int i = 0; i < 5; i++) {
                loginRequest("private-login-name", "private-login-password")
                        .when().post("/auth/login").then().statusCode(401);
            }
            loginRequest("private-login-name", "private-login-password")
                    .when().post("/auth/login").then().statusCode(429);
            given().header("Authorization", "Bearer private-token")
                    .when().get("/auth/me").then().statusCode(401);
            given().auth().preemptive().basic("private-staff-name", "private-staff-password")
                    .when().get("/auth/staff").then().statusCode(401);

            assertEquals(8, messages.size());
            assertEquals(5, messages.stream().filter("Practice login rejected"::equals).count());
            assertEquals(1, messages.stream().filter("Practice login throttled"::equals).count());
            assertEquals(1, messages.stream().filter("Practice authentication rejected"::equals).count());
            assertEquals(1, messages.stream().filter("Staff authentication rejected"::equals).count());
        } finally {
            authLogger.detachAppender(capture);
            filterLogger.detachAppender(capture);
            capture.stop();
        }
    }

    private static String username() {
        return "rehash-" + UUID.randomUUID().toString().substring(0, 8);
    }

    private static void createAccount(String username, String passwordHash) {
        inTransaction(() -> {
            PracticeAccount account = new PracticeAccount();
            account.username = username;
            account.practiceName = "Migration Practice";
            account.passwordHash = passwordHash;
            em.persist(account);
        });
    }

    private static String hashOf(String username) {
        return transaction.execute(status -> account(username).passwordHash);
    }

    private static String hashAt(String password, int iterations) throws GeneralSecurityException {
        byte[] salt = "fixture-salt-123".getBytes(StandardCharsets.UTF_8);
        PBEKeySpec spec = new PBEKeySpec(password.toCharArray(), salt, iterations, 256);
        try {
            byte[] hash = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded();
            return "pbkdf2$" + iterations + "$" + Base64.getEncoder().encodeToString(salt)
                    + "$" + Base64.getEncoder().encodeToString(hash);
        } finally {
            spec.clearPassword();
        }
    }

    private static io.restassured.specification.RequestSpecification loginRequest(String username, String password) {
        return given().contentType(ContentType.JSON)
                .body("{\"username\":\"%s\",\"password\":\"%s\",\"deviceName\":\"Test device\"}".formatted(username, password));
    }

    private static String login(String username, String password) {
        return loginRequest(username, password).when().post("/auth/login").then().statusCode(200).extract().path("accessToken");
    }
}
