package de.kvb.insthealthcom.api;

import de.kvb.insthealthcom.api.model.PracticeActivity;
import de.kvb.insthealthcom.api.model.TimelineEvent;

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
@Path("/api/kvb/activity")
@jakarta.annotation.Generated(value = "org.openapitools.codegen.languages.JavaJAXRSSpecServerCodegen", comments = "Generator version: 7.28.0")
public interface ActivityApi {

    /**
     * 
     *
     * @param username 
     * @return Timeline
     * @return Unknown username
     */
    @GET
    @Path("/{username}/timeline")
    @Produces({ "application/json" })
    Response getPracticeTimeline(@PathParam("username") String username
);


    /**
     * 
     *
     * @return Activity per practice
     */
    @GET
    @Produces({ "application/json" })
    Response listPracticeActivity();

}
