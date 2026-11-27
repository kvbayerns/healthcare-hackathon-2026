package de.kvb.insthealthcom;

import jakarta.transaction.Transactional;
import jakarta.ws.rs.BadRequestException;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.QueryParam;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;

import java.time.Instant;
import java.time.format.DateTimeParseException;
import java.util.List;
import java.util.Set;

@Path("/api/status")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
public class StatusResource {

    /** The only values in contracts/mobile-api.md; anything else would silently break dashboard counts. */
    static final Set<String> STATUSES = Set.of("OPERATIONAL", "LIMITED", "CLOSED");

    public record CreateStatusRequest(String practiceName, String status, String message) {}

    /** Dashboard only. {@code since} (ISO 8601) returns just the reports newer than that, for cheap polling. */
    @GET
    public List<PracticeStatus> list(@QueryParam("since") String since) {
        if (since == null || since.isBlank()) {
            return PracticeStatus.list("order by updatedAt desc");
        }
        try {
            return PracticeStatus.list("updatedAt > ?1 order by updatedAt desc", Instant.parse(since));
        } catch (DateTimeParseException e) {
            throw new BadRequestException("since must be an ISO 8601 instant, e.g. 2026-11-27T10:15:00Z");
        }
    }

    @POST
    @Transactional
    public Response create(CreateStatusRequest request) {
        if (request == null) {
            throw new BadRequestException("practiceName and status are required");
        }
        PracticeStatus entity = new PracticeStatus();
        entity.practiceName = Input.text(request.practiceName(), "practiceName", Input.NAME_MAX, true);
        String status = Input.text(request.status(), "status", 20, true);
        if (!STATUSES.contains(status)) {
            throw new BadRequestException("status must be one of OPERATIONAL, LIMITED, CLOSED");
        }
        entity.status = status;
        entity.message = Input.text(request.message(), "message", 255, false); // column is VARCHAR(255)
        entity.updatedAt = Instant.now();
        entity.persist();
        return Response.status(Response.Status.CREATED).entity(entity).build();
    }
}
