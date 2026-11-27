package de.kvb.insthealthcom.api;

import de.kvb.insthealthcom.api.model.AnswerReport;
import de.kvb.insthealthcom.api.model.CreateMessageRequest;
import de.kvb.insthealthcom.api.model.MessageSummary;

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
@Path("/api/kvb/messages")
@jakarta.annotation.Generated(value = "org.openapitools.codegen.languages.JavaJAXRSSpecServerCodegen", comments = "Generator version: 7.28.0")
public interface KvbApi {

    /**
     * 
     *
     * @param createMessageRequest 
     * @return Message sent
     * @return Missing or invalid field
     */
    @POST
    @Consumes({ "application/json" })
    @Produces({ "application/json" })
    Response createKvbMessage(@Valid @NotNull CreateMessageRequest createMessageRequest
);


    /**
     * 
     *
     * @param id 
     * @return Answer report
     * @return Unknown message
     */
    @GET
    @Path("/{id}/answers")
    @Produces({ "application/json" })
    Response getKvbMessageAnswers(@PathParam("id") String id
);


    /**
     * 
     *
     * @return Sent messages
     */
    @GET
    @Produces({ "application/json" })
    Response listKvbMessages();

}
