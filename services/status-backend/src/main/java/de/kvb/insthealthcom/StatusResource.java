package de.kvb.insthealthcom;

import jakarta.transaction.Transactional;
import jakarta.ws.rs.BadRequestException;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;

import java.time.Instant;
import java.util.List;

@Path("/api/status")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
public class StatusResource {

    public record CreateStatusRequest(String practiceName, String status, String message) {}

    @GET
    public List<PracticeStatus> list() {
        return PracticeStatus.list("order by updatedAt desc");
    }

    @POST
    @Transactional
    public Response create(CreateStatusRequest request) {
        if (request == null || isBlank(request.practiceName()) || isBlank(request.status())) {
            throw new BadRequestException("practiceName and status are required");
        }
        PracticeStatus entity = new PracticeStatus();
        entity.practiceName = request.practiceName().trim();
        entity.status = request.status().trim();
        entity.message = request.message() != null ? request.message().trim() : null;
        entity.updatedAt = Instant.now();
        entity.persist();
        return Response.status(Response.Status.CREATED).entity(entity).build();
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}
