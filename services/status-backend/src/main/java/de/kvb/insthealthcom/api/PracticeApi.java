package de.kvb.insthealthcom.api;

import de.kvb.insthealthcom.api.model.AnswerRequest;
import de.kvb.insthealthcom.api.model.PracticeMessage;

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
@Path("/api/practice/messages")
@jakarta.annotation.Generated(value = "org.openapitools.codegen.languages.JavaJAXRSSpecServerCodegen", comments = "Generator version: 7.28.0")
public interface PracticeApi {

    /**
     * 
     *
     * @param id 
     * @param xPracticeName URL-encoded practice name; at most 200 characters after decoding.
     * @param answerRequest 
     * @return Existing answer changed
     * @return First answer stored
     * @return Invalid header, message is not a SURVEY, or answer is not one of its options
     * @return Unknown message, or not addressed to this practice
     */
    @POST
    @Path("/{id}/answers")
    @Consumes({ "application/json" })
    Response answerPracticeMessage(@PathParam("id") String id
,@HeaderParam("X-Practice-Name") @NotNull   String xPracticeName
,@Valid @NotNull AnswerRequest answerRequest
);


    /**
     * 
     *
     * @param xPracticeName URL-encoded practice name; at most 200 characters after decoding.
     * @return Inbox
     * @return `X-Practice-Name` missing or invalid
     */
    @GET
    @Produces({ "application/json" })
    Response listPracticeMessages(@HeaderParam("X-Practice-Name") @NotNull   String xPracticeName
);

}
