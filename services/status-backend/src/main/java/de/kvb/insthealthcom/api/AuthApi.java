package de.kvb.insthealthcom.api;

import de.kvb.insthealthcom.api.model.AuthUser;
import de.kvb.insthealthcom.api.model.LoginRequest;
import de.kvb.insthealthcom.api.model.LoginResponse;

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
@Path("/auth")
@jakarta.annotation.Generated(value = "org.openapitools.codegen.languages.JavaJAXRSSpecServerCodegen", comments = "Generator version: 7.28.0")
public interface AuthApi {

    /**
     * 
     *
     * @param loginRequest 
     * @return Signed in
     * @return Wrong username or password, or account blocked
     * @return Too many failed attempts, try again later
     */
    @POST
    @Path("/login")
    @Consumes({ "application/json" })
    @Produces({ "application/json" })
    Response login(@Valid @NotNull LoginRequest loginRequest
);


    /**
     * 
     *
     * @param authorization &#x60;Bearer &lt;token&gt;&#x60; from /auth/login. On practice endpoints it replaces X-Practice-Name (the server decides who the practice is).
     * @return Signed out
     */
    @POST
    @Path("/logout")
    Response logout(@HeaderParam("Authorization")   String authorization
);


    /**
     * 
     *
     * @param authorization &#x60;Bearer &lt;token&gt;&#x60; from /auth/login. On practice endpoints it replaces X-Practice-Name (the server decides who the practice is).
     * @return Current user
     * @return Token missing, unknown or revoked
     */
    @GET
    @Path("/me")
    @Produces({ "application/json" })
    Response me(@HeaderParam("Authorization")   String authorization
);

}
