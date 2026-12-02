package de.kvb.insthealthcom.web;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "operator.oidc")
public record OperatorOidcProperties(
        boolean enabled,
        String authority,
        String clientId,
        String issuerUri,
        String jwkSetUri,
        String audience) {
}
