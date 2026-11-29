package de.kvb.insthealthcom.web;

import org.springframework.test.context.TestPropertySource;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.security.oauth2.jwt.BadJwtException;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;

import java.time.Instant;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static io.restassured.RestAssured.given;

@TestPropertySource(properties = {
        "operator.oidc.enabled=true",
        "operator.oidc.authority=http://localhost:8180/realms/kvb-demo",
        "operator.oidc.client-id=operator-web",
        "operator.oidc.issuer-uri=http://localhost:8180/realms/kvb-demo",
        "operator.oidc.jwk-set-uri=http://localhost:8180/realms/kvb-demo/protocol/openid-connect/certs",
        "operator.oidc.audience=operator-api"
})
@Import(OperatorOidcSecurityTest.TokenDecoderConfig.class)
class OperatorOidcSecurityTest extends SpringApiTest {
    @Test
    void operatorAccessTokenCanReadTheStaffApiThroughTheOidcChain() {
        given()
                .header("X-Operator-Auth", "oidc")
                .header("Authorization", "Bearer test-operator-token")
                .when().get("/api/kvb/accounts")
                .then().statusCode(200);
    }

    @Test
    void legacyBasicRequestsRemainAvailableWithoutTheOidcMarker() {
        given()
                .auth().preemptive().basic(TestSecurityProfile.USERNAME, TestSecurityProfile.PASSWORD)
                .when().get("/api/kvb/accounts")
                .then().statusCode(200);
    }

    @Test
    void operatorAccessTokenCannotAuthenticatePracticeRequests() {
        given()
                .header("X-Operator-Auth", "oidc")
                .header("Authorization", "Bearer test-operator-token")
                .when().get("/api/practice/messages")
                .then().statusCode(401);
    }

    @Test
    void oidcMarkerPreventsCachedBasicCredentialsFromFallingBackToBasic() {
        var response = given()
                .auth().preemptive().basic(TestSecurityProfile.USERNAME, TestSecurityProfile.PASSWORD)
                .header("X-Operator-Auth", "oidc")
                .when().get("/api/kvb/accounts")
                .then().extract().response();
        assertEquals(401, response.statusCode());
        assertNull(response.getHeader("WWW-Authenticate"));
    }

    @Test
    void oidcOperatorTokenStillNeedsTheStaffWriteGuard() {
        String origin = "http://localhost:" + io.restassured.RestAssured.port;
        var rejected = given()
                .header("X-Operator-Auth", "oidc")
                .header("Authorization", "Bearer test-operator-token")
                .contentType("application/json")
                .body("{\"username\":\"oidc-practice\",\"practiceName\":\"OIDC test practice\"}")
                .when().post("/api/kvb/accounts").then().extract().response();
        assertEquals(403, rejected.statusCode());

        given()
                .header("X-Operator-Auth", "oidc")
                .header("Authorization", "Bearer test-operator-token")
                .header("X-Requested-With", "XMLHttpRequest")
                .header("Origin", origin)
                .contentType("application/json")
                .body("{\"username\":\"oidc-practice\",\"practiceName\":\"OIDC test practice\"}")
                .when().post("/api/kvb/accounts").then().statusCode(201);
    }

    @TestConfiguration(proxyBeanMethods = false)
    static class TokenDecoderConfig {
        @Bean
        @Primary
        JwtDecoder testJwtDecoder() {
            return token -> {
                if (!"test-operator-token".equals(token)) {
                    throw new BadJwtException("invalid test token");
                }
                Instant now = Instant.now();
                return Jwt.withTokenValue(token)
                        .header("alg", "RS256")
                        .issuer("http://localhost:8180/realms/kvb-demo")
                        .subject("staffdemo")
                        .audience(List.of("operator-api"))
                        .claim("resource_access", Map.of("operator-api", Map.of("roles", List.of("operator"))))
                        .issuedAt(now)
                        .expiresAt(now.plusSeconds(60))
                        .build();
            };
        }
    }
}
