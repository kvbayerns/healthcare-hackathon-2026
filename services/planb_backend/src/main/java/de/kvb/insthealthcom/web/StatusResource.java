package de.kvb.insthealthcom.web;

import de.kvb.insthealthcom.model.PracticeStatus;
import de.kvb.insthealthcom.repository.Queries;

import org.springframework.web.bind.annotation.RestController;
import org.springframework.beans.factory.annotation.Autowired;
import jakarta.persistence.EntityManager;

import de.kvb.insthealthcom.api.StatusApi;
import de.kvb.insthealthcom.api.model.CreateStatusRequest;
import de.kvb.insthealthcom.api.model.Status;
import jakarta.transaction.Transactional;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import java.time.Instant;
import java.util.Arrays;
import java.util.List;

/** Paths and request constraints come from both OpenAPI contracts via {@link StatusApi}. */
@RestController
@Transactional
public class StatusResource implements StatusApi {
    @Autowired EntityManager entityManager;
    @Autowired Queries queries;


    @Autowired HttpServletRequest request;

    @Override
    public ResponseEntity<List<de.kvb.insthealthcom.api.model.PracticeStatus>> listStatus(Instant since) {
        List<PracticeStatus> rows = since == null
                ? queries.select(PracticeStatus.class, "from PracticeStatus order by updatedAt desc")
                : queries.select(PracticeStatus.class, "from PracticeStatus where updatedAt > ?1 order by updatedAt desc", since);
        // Rows stored before status values were validated would break the enum; they count as "no report".
        return ResponseEntity.ok(rows.stream()
                .filter(r -> Arrays.stream(Status.values()).anyMatch(v -> v.toString().equals(r.status)))
                .map(StatusResource::toModel)
                .toList());
    }

    @Override
    @Transactional
    public ResponseEntity<de.kvb.insthealthcom.api.model.PracticeStatus> createStatus(CreateStatusRequest request) {
        PracticeStatus entity = new PracticeStatus();
        // The authentication filter replaces this header with the validated token's practice.
        entity.practiceName = (String) this.request.getAttribute("authenticatedPractice");
        entity.status = request.getStatus().toString();
        entity.message = Input.text(request.getMessage(), "message", 255, false); // column is VARCHAR(255)
        entity.updatedAt = Instant.now();
        entityManager.persist(entity);
        return ResponseEntity.status(HttpStatus.CREATED).body(toModel(entity));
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
