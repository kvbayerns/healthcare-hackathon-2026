package de.kvb.insthealthcom;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.core.io.ClassPathResource;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;

import java.io.InputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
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
    void directoriesServeTheirOwnIndexOverHttp() throws Exception {
        HttpClient client = HttpClient.newHttpClient();
        for (String path : new String[] {"/app/", "/praxis/", "/praxis-v2/", "/v2/"}) {
            byte[] expected;
            try (InputStream index = new ClassPathResource("static" + path + "index.html").getInputStream()) {
                expected = index.readAllBytes();
            }
            if (path.equals("/app/")) {
                assertTrue(new String(expected, StandardCharsets.UTF_8).contains("Static app index fixture"));
            }
            HttpResponse<byte[]> directory = get(client, path);
            HttpResponse<byte[]> index = get(client, path + "index.html");
            assertEquals(200, directory.statusCode(), path);
            assertEquals(200, index.statusCode(), path + "index.html");
            assertTrue(directory.headers().firstValue("Content-Type").orElse("").startsWith("text/html"), path);
            assertArrayEquals(expected, directory.body(), path);
            assertArrayEquals(expected, index.body(), path + "index.html");
            assertArrayEquals(index.body(), directory.body(), path);
        }
    }

    private HttpResponse<byte[]> get(HttpClient client, String path) throws Exception {
        HttpRequest request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path)).GET().build();
        return client.send(request, HttpResponse.BodyHandlers.ofByteArray());
    }
}
