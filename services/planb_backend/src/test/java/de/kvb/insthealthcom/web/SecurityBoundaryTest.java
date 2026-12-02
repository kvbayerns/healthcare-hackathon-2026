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
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.io.ByteArrayInputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Base64;
import java.util.Map;

import static de.kvb.insthealthcom.web.TestRequests.staff;
import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.nullValue;
import static org.junit.jupiter.api.Assertions.assertEquals;

@Testcontainers
@ActiveProfiles(value = "prod", inheritProfiles = false)
@TestPropertySource(properties = {
        "spring.datasource.url=jdbc:postgresql://unconfigured.invalid/unused",
        "spring.datasource.username=unused", "spring.datasource.password=unused",
        "CORS_ORIGINS=https://allowed.example,http://localhost:1,http://localhost:2"
})
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_CLASS)
class SecurityBoundaryTest extends SpringApiTest {
    private static final int MAX_BODY = 2 * 1024 * 1024;
    private static final String ALLOWED_ORIGIN = "https://allowed.example";

    @Container
    static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer("postgres:19-alpine");

    @DynamicPropertySource
    static void postgres(DynamicPropertyRegistry properties) {
        properties.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        properties.add("spring.datasource.username", POSTGRES::getUsername);
        properties.add("spring.datasource.password", POSTGRES::getPassword);
    }

    @Test
    void corsAllowsConfiguredOriginAndRejectsOtherOriginsIncludingPreflight() {
        staff().header("Origin", ALLOWED_ORIGIN).get("/api/kvb/accounts").then().statusCode(200)
                .header("Access-Control-Allow-Origin", ALLOWED_ORIGIN);
        staff().header("Origin", "https://disallowed.example").get("/api/kvb/accounts").then().statusCode(403)
                .header("Access-Control-Allow-Origin", nullValue());

        given().header("Origin", ALLOWED_ORIGIN).header("Access-Control-Request-Method", "POST")
                .header("Access-Control-Request-Headers", "authorization,content-type")
                .options("/auth/login").then().statusCode(200)
                .header("Access-Control-Allow-Origin", ALLOWED_ORIGIN)
                .header("Access-Control-Allow-Methods", containsString("POST"))
                .header("Access-Control-Allow-Headers", containsString("Authorization"))
                .header("Access-Control-Allow-Headers", containsString("Content-Type"));
        given().header("Origin", "https://disallowed.example").header("Access-Control-Request-Method", "POST")
                .options("/auth/login").then().statusCode(403)
                .header("Access-Control-Allow-Origin", nullValue());
    }

    @Test
    void staffWritesRequireExactOriginEvenWhenCorsAllowsAnotherPort() {
        String otherOrigin = "http://localhost:" + (port == 1 ? 2 : 1);
        staff().header("Origin", otherOrigin).get("/api/kvb/accounts").then().statusCode(200)
                .header("Access-Control-Allow-Origin", otherOrigin);
        staff().header("Origin", otherOrigin).contentType(ContentType.JSON)
                .body(Map.of("username", "wrong-origin", "practiceName", "Wrong Origin", "password", "password-123"))
                .post("/api/kvb/accounts").then().statusCode(403);
        staff().get("/api/kvb/accounts").then().statusCode(200)
                .body("username", not(hasItem("wrong-origin")));

        staff().header("Origin", "http://localhost:" + port).contentType(ContentType.JSON)
                .body(Map.of("username", "same-origin", "practiceName", "Same Origin", "password", "password-123"))
                .post("/api/kvb/accounts").then().statusCode(201).body("username", is("same-origin"));
        staff().get("/api/kvb/accounts").then().statusCode(200).body("username", hasItem("same-origin"));
    }

    @Test
    void authenticationAndValidationErrorsCarrySecurityHeaders() {
        given().get("/api/kvb/accounts").then().statusCode(401)
                .header("X-Content-Type-Options", "nosniff").header("X-Frame-Options", "DENY");
        staff().contentType(ContentType.JSON).body("{}").post("/api/kvb/accounts").then().statusCode(400)
                .header("X-Content-Type-Options", "nosniff").header("X-Frame-Options", "DENY");
    }

    @Test
    void contentLengthBodyLimitPreservesStateWhenOversized() throws Exception {
        assertBodyLimit(false);
    }

    @Test
    void chunkedBodyLimitPreservesStateWhenOversized() throws Exception {
        assertBodyLimit(true);
    }

    private void assertBodyLimit(boolean chunked) throws Exception {
        HttpClient client = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1)
                .connectTimeout(Duration.ofSeconds(10)).build();
        ObjectMapper mapper = new ObjectMapper();
        byte[] accepted = dashboardBody(MAX_BODY, 'a');
        byte[] rejected = dashboardBody(MAX_BODY + 1, 'b');

        assertEquals(204, putDashboard(client, accepted, chunked));
        JsonNode expected = mapper.readTree(accepted);
        assertEquals(expected, readDashboard(mapper));
        assertEquals(413, putDashboard(client, rejected, chunked));
        assertEquals(expected, readDashboard(mapper));
    }

    private int putDashboard(HttpClient client, byte[] body, boolean chunked) throws Exception {
        HttpRequest.BodyPublisher publisher = chunked
                ? HttpRequest.BodyPublishers.ofInputStream(() -> new ByteArrayInputStream(body))
                : HttpRequest.BodyPublishers.ofByteArray(body);
        String credentials = Base64.getEncoder().encodeToString(
                (TestSecurityProfile.USERNAME + ":" + TestSecurityProfile.PASSWORD).getBytes(StandardCharsets.UTF_8));
        HttpRequest request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/dashboard/state"))
                .timeout(Duration.ofSeconds(30)).header("Authorization", "Basic " + credentials)
                .header("X-Requested-With", "XMLHttpRequest").header("Content-Type", "application/json")
                .PUT(publisher).build();
        return client.send(request, HttpResponse.BodyHandlers.discarding()).statusCode();
    }

    private static byte[] dashboardBody(int bytes, char fill) {
        String prefix = "{\"lang\":\"en\",\"hours\":0,\"threshold\":8,\"requests\":[],\"surveys\":[],"
                + "\"reports\":[],\"messages\":[],\"history\":[\"";
        String suffix = "\"],\"addedOffices\":[],\"addedDoctors\":[],\"linkedDoctors\":[],\"overrides\":{}}";
        return (prefix + String.valueOf(fill).repeat(bytes - prefix.length() - suffix.length()) + suffix)
                .getBytes(StandardCharsets.UTF_8);
    }

    private static JsonNode readDashboard(ObjectMapper mapper) throws Exception {
        return mapper.readTree(staff().get("/api/dashboard/state").then().statusCode(200).extract().asString());
    }
}
