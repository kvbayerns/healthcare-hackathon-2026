package de.kvb.insthealthcom;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("demo")
@TestPropertySource(properties = {
        "staff.auth.username=test-staff", "staff.auth.password=test-staff-password",
        "spring.datasource.url=jdbc:h2:mem:static-routes-${random.uuid};DB_CLOSE_DELAY=-1"
})
class StaticDirectoryRoutesTest {
    @LocalServerPort
    int port;

    @Test
    void onlyOperatorFrontendServesBrowserUi() throws Exception {
        HttpClient client = HttpClient.newHttpClient();
        HttpResponse<byte[]> operator = get(client, "/operator/");
        assertEquals(200, operator.statusCode(), "/operator/");
        assertTrue(operator.headers().firstValue("Content-Type").orElse("").startsWith("text/html"));
        assertTrue(new String(operator.body(), StandardCharsets.UTF_8).contains("<app-root"));
        HttpResponse<byte[]> openapi = get(client, "/q/openapi");
        assertEquals(200, openapi.statusCode(), "/q/openapi");
        assertTrue(openapi.headers().firstValue("Content-Type").orElse("").startsWith("application/json"));

        for (String path : new String[] {"/app", "/app/", "/app/index.html", "/praxis/", "/praxis/index.html",
                "/praxis-v2/", "/praxis-v2/index.html", "/starter.html", "/q/swagger-ui",
                "/q/swagger-ui/", "/webjars/swagger-ui/5.36.0/index.html",
                "/webjars/swagger-ui/5.36.0/swagger-ui.css"}) {
            assertEquals(404, get(client, path).statusCode(), path);
        }
    }

    @Test
    void retiredDashboardEntriesRedirectForGetAndHeadPreservingQuery() throws Exception {
        HttpClient client = HttpClient.newHttpClient();
        String query = "campaign=legacy&from=v2";
        for (String path : new String[] {"/", "/v2", "/v2/"}) {
            for (String method : new String[] {"GET", "HEAD"}) {
                HttpResponse<byte[]> response = send(client, path + "?" + query, method);
                assertEquals(302, response.statusCode(), method + " " + path);
                URI location = URI.create(response.headers().firstValue("Location").orElseThrow());
                assertEquals("/operator/", location.getPath(), method + " " + path);
                assertEquals(query, location.getRawQuery(), method + " " + path);
            }
        }
    }

    private HttpResponse<byte[]> send(HttpClient client, String path, String method) throws Exception {
        HttpRequest request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path))
                .method(method, HttpRequest.BodyPublishers.noBody()).build();
        return client.send(request, HttpResponse.BodyHandlers.ofByteArray());
    }

    private HttpResponse<byte[]> get(HttpClient client, String path) throws Exception {
        HttpRequest request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path)).GET().build();
        return client.send(request, HttpResponse.BodyHandlers.ofByteArray());
    }
}

