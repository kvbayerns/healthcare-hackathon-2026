package de.kvb.insthealthcom;

import java.io.IOException;
import java.net.ServerSocket;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** Exercises the repackaged Spring Boot jar, not the test application context. */
class GreetingResourceIT {
    @Test
    void testHelloEndpointInPackagedApplication() throws Exception {
        Path jar = Path.of(System.getProperty("planb.test.jar", "target/planb-backend.jar"));
        assertTrue(Files.isRegularFile(jar), "Missing packaged application: " + jar);
        int port;
        try (ServerSocket socket = new ServerSocket(0)) {
            port = socket.getLocalPort();
        }
        Path log = Files.createTempFile("planb-packaged-it-", ".log");
        Process process = new ProcessBuilder(Path.of(System.getProperty("java.home"), "bin", "java").toString(),
                "-jar", jar.toString(), "--server.port=" + port)
                .redirectErrorStream(true).redirectOutput(log.toFile()).start();
        try {
            HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(1)).build();
            HttpRequest request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/hello"))
                    .timeout(Duration.ofSeconds(2)).build();
            long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(60);
            HttpResponse<String> response = null;
            while (process.isAlive() && System.nanoTime() < deadline) {
                try {
                    response = client.send(request, HttpResponse.BodyHandlers.ofString());
                    break;
                } catch (IOException unavailable) {
                    Thread.sleep(100);
                }
            }
            assertTrue(response != null, "Packaged application did not start:\n" + Files.readString(log));
            assertEquals(200, response.statusCode());
            assertEquals("Hello from Quarkus REST", response.body());
        } finally {
            process.destroy();
            if (!process.waitFor(5, TimeUnit.SECONDS)) {
                process.destroyForcibly();
                process.waitFor();
            }
            Files.deleteIfExists(log);
        }
    }
}
