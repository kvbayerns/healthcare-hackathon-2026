package de.kvb.insthealthcom.api;

import de.kvb.insthealthcom.api.model.DoctorPage;
import de.kvb.insthealthcom.api.model.PracticeDetail;
import de.kvb.insthealthcom.api.model.PracticePage;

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
public interface PracticesApi {

    /**
     * 
     *
     * @param id 
     * @return Practice
     * @return Unknown practice
     */
    @GET
    @Path("/api/kvb/practices/{id}")
    @Produces({ "application/json" })
    Response getPractice(@PathParam("id") String id
);


    /**
     * 
     *
     * @param q Case-insensitive text search
     * @param specialty 
     * @param page Zero-based page number
     * @param size 
     * @return One page of doctors
     */
    @GET
    @Path("/api/kvb/doctors")
    @Produces({ "application/json" })
    Response listDoctors(@QueryParam("q") @Size(max=100)   String q
,@QueryParam("specialty")   String specialty
,@QueryParam("page") @Min(0) @DefaultValue("0")   Integer page
,@QueryParam("size") @Min(1) @Max(200) @DefaultValue("50")   Integer size
);


    /**
     * 
     *
     * @param q Case-insensitive text search
     * @param region Regierungsbezirk, e.g. Oberbayern
     * @param specialty German specialty name, e.g. Allgemeinmedizin
     * @param page Zero-based page number
     * @param size 
     * @return One page of practices
     */
    @GET
    @Path("/api/kvb/practices")
    @Produces({ "application/json" })
    Response listPractices(@QueryParam("q") @Size(max=100)   String q
,@QueryParam("region")   String region
,@QueryParam("specialty")   String specialty
,@QueryParam("page") @Min(0) @DefaultValue("0")   Integer page
,@QueryParam("size") @Min(1) @Max(200) @DefaultValue("50")   Integer size
);

}
