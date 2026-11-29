package de.kvb.insthealthcom;

import de.kvb.insthealthcom.api.StaffAuthApi;
import jakarta.ws.rs.core.Response;

import java.net.URI;

/** Browser navigation establishes Basic credentials before returning to the dashboard. */
public class StaffLoginResource implements StaffAuthApi {
    @Override
    public Response staffLogin() {
        return Response.seeOther(URI.create("/")).build();
    }
}
