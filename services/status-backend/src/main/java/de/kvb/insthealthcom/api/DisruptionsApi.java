package de.kvb.insthealthcom.api;

import de.kvb.insthealthcom.api.model.Disruption;
import de.kvb.insthealthcom.api.model.ReportDisruptionRequest;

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
@Path("")
@jakarta.annotation.Generated(value = "org.openapitools.codegen.languages.JavaJAXRSSpecServerCodegen", comments = "Generator version: 7.28.0")
public interface DisruptionsApi {

    /**
     * 
     *
     * @param state &#x60;open&#x60; (default), &#x60;resolved&#x60; or &#x60;all&#x60;
     * @return Disruptions
     */
    @GET
    @Path("/api/kvb/disruptions")
    @Produces({ "application/json" })
    Response listKvbDisruptions(@QueryParam("state")   String state
);


    /**
     * 
     *
     * @param xPracticeName URL-encoded practice name; at most 200 characters after decoding.
     * @param state &#x60;open&#x60; (default), &#x60;resolved&#x60; or &#x60;all&#x60;
     * @return Disruptions
     * @return Invalid header or state
     */
    @GET
    @Path("/api/practice/disruptions")
    @Produces({ "application/json" })
    Response listOwnDisruptions(@HeaderParam("X-Practice-Name") @NotNull   String xPracticeName
,@QueryParam("state")   String state
);


    /**
     * 
     *
     * @param xPracticeName URL-encoded practice name; at most 200 characters after decoding.
     * @param reportDisruptionRequest 
     * @return Stored (or the existing one, if clientId was already used by this practice)
     * @return Invalid header, kind or note
     */
    @POST
    @Path("/api/practice/disruptions")
    @Consumes({ "application/json" })
    @Produces({ "application/json" })
    Response reportDisruption(@HeaderParam("X-Practice-Name") @NotNull   String xPracticeName
,@Valid @NotNull ReportDisruptionRequest reportDisruptionRequest
);


    /**
     * 
     *
     * @param id 
     * @return Resolved (idempotent)
     * @return Unknown disruption
     */
    @POST
    @Path("/api/kvb/disruptions/{id}/resolve")
    @Produces({ "application/json" })
    Response resolveKvbDisruption(@PathParam("id") String id
);


    /**
     * 
     *
     * @param id 
     * @param xPracticeName URL-encoded practice name; at most 200 characters after decoding.
     * @return Resolved (idempotent)
     * @return Unknown, or not this practice's disruption
     */
    @POST
    @Path("/api/practice/disruptions/{id}/resolve")
    @Produces({ "application/json" })
    Response resolveOwnDisruption(@PathParam("id") String id
,@HeaderParam("X-Practice-Name") @NotNull   String xPracticeName
);

}
