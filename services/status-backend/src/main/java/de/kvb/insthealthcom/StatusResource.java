package de.kvb.insthealthcom;

import de.kvb.insthealthcom.api.StatusApi;
import de.kvb.insthealthcom.api.model.CreateStatusRequest;
import de.kvb.insthealthcom.api.model.Status;
import jakarta.transaction.Transactional;
import jakarta.ws.rs.BadRequestException;
import jakarta.ws.rs.core.Context;
import jakarta.ws.rs.core.HttpHeaders;
import jakarta.ws.rs.core.Response;

import java.time.Instant;
import java.util.Arrays;
import java.util.List;

/** Paths and request constraints come from contracts/openapi.yaml via {@link StatusApi}. */
public class StatusResource implements StatusApi {

    @Context
    HttpHeaders headers;

    @Override
    public Response listStatus(Instant since) {
        List<PracticeStatus> rows = since == null
                ? PracticeStatus.list("order by updatedAt desc")
                : PracticeStatus.list("updatedAt > ?1 order by updatedAt desc", since);
        // Rows stored before status values were validated would break the enum; they count as "no report".
        return Response.ok(rows.stream()
                .filter(r -> Arrays.stream(Status.values()).anyMatch(v -> v.toString().equals(r.status)))
                .map(StatusResource::toModel)
                .toList()).build();
    }

    @Override
    @Transactional
    public Response createStatus(CreateStatusRequest request) {
        PracticeStatus entity = new PracticeStatus();
        // With a login token PracticeAuthFilter has set X-Practice-Name: the token, not the body, decides the practice (G2).
        entity.practiceName = headers.getHeaderString("Authorization") != null
                ? Input.practiceHeader(headers.getHeaderString("X-Practice-Name"))
                : Input.text(request.getPracticeName(), "practiceName", Input.NAME_MAX, true);
        entity.status = request.getStatus().toString();
        entity.message = Input.text(request.getMessage(), "message", 255, false); // column is VARCHAR(255)
        entity.updatedAt = Instant.now();
        entity.persist();
        return Response.status(Response.Status.CREATED).entity(toModel(entity)).build();
    }

    static de.kvb.insthealthcom.api.model.PracticeStatus toModel(PracticeStatus e) {
        return new de.kvb.insthealthcom.api.model.PracticeStatus()
                .id(e.id)
                .practiceName(e.practiceName)
                .status(Status.fromValue(e.status))
                .message(e.message)
                .updatedAt(e.updatedAt);
    }
}
