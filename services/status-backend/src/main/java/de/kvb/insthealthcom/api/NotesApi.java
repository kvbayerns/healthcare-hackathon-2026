package de.kvb.insthealthcom.api;

import de.kvb.insthealthcom.api.model.PracticeNote;
import de.kvb.insthealthcom.api.model.PracticeNoteRequest;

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
public interface NotesApi {

    /**
     * 
     *
     * @param since Only messages sent after this instant.
     * @return Messages from practices
     * @return `since` is not an ISO 8601 instant
     */
    @GET
    @Path("/api/kvb/notes")
    @Produces({ "application/json" })
    Response listKvbNotes(@QueryParam("since")   java.time.Instant since
);


    /**
     * 
     *
     * @param xPracticeName URL-encoded practice name; at most 200 characters after decoding.
     * @return Sent messages
     * @return `X-Practice-Name` missing or invalid
     */
    @GET
    @Path("/api/practice/notes")
    @Produces({ "application/json" })
    Response listOwnPracticeNotes(@HeaderParam("X-Practice-Name") @NotNull   String xPracticeName
);


    /**
     * 
     *
     * @param id 
     * @return Marked as read
     * @return Unknown message
     */
    @POST
    @Path("/api/kvb/notes/{id}/read")
    Response markKvbNoteRead(@PathParam("id") String id
);


    /**
     * 
     *
     * @param xPracticeName URL-encoded practice name; at most 200 characters after decoding.
     * @param practiceNoteRequest 
     * @return Stored
     * @return Invalid header or text
     */
    @POST
    @Path("/api/practice/notes")
    @Consumes({ "application/json" })
    @Produces({ "application/json" })
    Response sendPracticeNote(@HeaderParam("X-Practice-Name") @NotNull   String xPracticeName
,@Valid @NotNull PracticeNoteRequest practiceNoteRequest
);

}
