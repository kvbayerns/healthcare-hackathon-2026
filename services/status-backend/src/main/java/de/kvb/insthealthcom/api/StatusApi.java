package de.kvb.insthealthcom.api;

import de.kvb.insthealthcom.api.model.CreateStatusRequest;
import de.kvb.insthealthcom.api.model.PracticeStatus;

import jakarta.ws.rs.*;
import jakarta.ws.rs.core.Response;


import java.io.InputStream;
import java.util.Map;
import java.util.List;
import jakarta.validation.constraints.*;
import jakarta.validation.Valid;

/**
* Represents a collection of functions to interact with the API endpoints.
*/
@Path("/api/status")
@jakarta.annotation.Generated(value = "org.openapitools.codegen.languages.JavaJAXRSSpecServerCodegen", comments = "Generator version: 7.28.0")
public interface StatusApi {

    /**
     * 
     *
     * @param createStatusRequest 
     * @return Report stored
     * @return Missing or invalid field
     */
    @POST
    @Consumes({ "application/json" })
    @Produces({ "application/json" })
    Response createStatus(@Valid @NotNull CreateStatusRequest createStatusRequest
);


    /**
     * 
     *
     * @param since Only reports newer than this instant (for polling).
     * @return Status reports
     * @return `since` is not an ISO 8601 instant
     */
    @GET
    @Produces({ "application/json" })
    Response listStatus(@QueryParam("since")   java.time.Instant since
);

}
