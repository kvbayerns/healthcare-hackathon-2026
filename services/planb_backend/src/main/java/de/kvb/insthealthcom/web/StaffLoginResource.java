package de.kvb.insthealthcom.web;

import org.springframework.web.bind.annotation.RestController;

import de.kvb.insthealthcom.api.StaffAuthApi;
import de.kvb.insthealthcom.api.model.OperatorOidcConfig;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import java.net.URI;

/** Browser navigation establishes Basic credentials before returning to the dashboard. */
@RestController
public class StaffLoginResource implements StaffAuthApi {
    private final OperatorOidcProperties oidc;

    public StaffLoginResource(OperatorOidcProperties oidc) {
        this.oidc = oidc;
    }

    @Override
    public ResponseEntity<OperatorOidcConfig> getOperatorOidcConfig() {
        return ResponseEntity.ok(new OperatorOidcConfig()
                .enabled(oidc.enabled())
                .authority(oidc.authority())
                .clientId(oidc.clientId()));
    }

    @Override
    public ResponseEntity<Void> staffLogin() {
        return ResponseEntity.status(HttpStatus.SEE_OTHER).location(URI.create("/")).build();
    }
}
