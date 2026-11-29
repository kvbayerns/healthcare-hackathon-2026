package de.kvb.insthealthcom.web;

import de.kvb.insthealthcom.model.DisruptionEntity;
import de.kvb.insthealthcom.model.PracticeStatus;
import de.kvb.insthealthcom.repository.Queries;

import org.springframework.web.bind.annotation.RestController;
import org.springframework.beans.factory.annotation.Autowired;
import jakarta.persistence.EntityManager;

import de.kvb.insthealthcom.api.DisruptionsApi;
import de.kvb.insthealthcom.api.model.Disruption;
import de.kvb.insthealthcom.api.model.DisruptionKind;
import de.kvb.insthealthcom.api.model.ReportDisruptionRequest;
import jakarta.transaction.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * Server-stored disruptions (practice and operator OpenAPI contracts). Every change also writes the practice status line
 * the app wrote before ("Störung: …" / "Störung behoben: …"), so the dashboard's status-based views keep working.
 */
@RestController
@Transactional
public class DisruptionsResource implements DisruptionsApi {
    @Autowired EntityManager entityManager;
    @Autowired Queries queries;


    /** German labels, identical to the app and to the dashboard's incident types. */
    static final Map<String, String> LABELS = Map.of("flood", "Hochwasser", "power", "Stromausfall", "storm", "Unwetter",
            "fire", "Waldbrand", "epidemic", "Epidemie", "comms", "Telefon-/Internetausfall", "chemical", "Chemieunfall",
            "defence", "Zivilschutz / Krieg", "other", "Sonstiges");

    @Override
    public ResponseEntity<List<Disruption>> listOwnDisruptions(String header, String state) {
        return ResponseEntity.ok(query(Input.practiceHeader(header), state));
    }

    @Override
    public ResponseEntity<List<Disruption>> listKvbDisruptions(String state) {
        return ResponseEntity.ok(query(null, state));
    }

    @Override
    public ResponseEntity<Disruption> reportDisruption(ReportDisruptionRequest req, String header) {
        String practice = Input.practiceHeader(header);
        String clientId = Input.text(req.getClientId(), "clientId", 80, false);
        if (clientId != null) {
            DisruptionEntity existing = queries.first(DisruptionEntity.class, "from DisruptionEntity where practiceName = ?1 and clientId = ?2", practice, clientId);
            if (existing != null) {
                return ResponseEntity.status(HttpStatus.CREATED).body(dto(existing)); // offline retry: same answer, no duplicate
            }
        }
        DisruptionEntity d = new DisruptionEntity();
        d.practiceName = practice;
        d.kind = req.getKind().toString();
        d.note = Input.text(req.getNote(), "note", 200, false);
        d.clientId = clientId;
        d.reportedAt = Instant.now();
        entityManager.persist(d);
        status(practice, "LIMITED", "Störung: " + LABELS.get(d.kind) + (d.note == null ? "" : " – " + d.note));
        return ResponseEntity.status(HttpStatus.CREATED).body(dto(d));
    }

    @Override
    public ResponseEntity<Disruption> resolveOwnDisruption(String rawId, String header) {
        String practice = Input.practiceHeader(header);
        DisruptionEntity d = byId(rawId);
        if (d == null || !d.practiceName.equals(practice)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND); // also for another practice's disruption: nothing to probe
        }
        return ResponseEntity.ok(dto(resolve(d, "practice")));
    }

    @Override
    public ResponseEntity<Disruption> resolveKvbDisruption(String rawId, String xRequestedWith) {
        DisruptionEntity d = byId(rawId);
        if (d == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
        return ResponseEntity.ok(dto(resolve(d, "kvb")));
    }

    /** Same rule as the app: OPERATIONAL when nothing is open any more, otherwise LIMITED with what is still open. */
    private DisruptionEntity resolve(DisruptionEntity d, String by) {
        if (d.resolvedAt != null) {
            return d; // idempotent
        }
        d.resolvedAt = Instant.now();
        d.resolvedBy = by;
        List<DisruptionEntity> open = queries.select(DisruptionEntity.class, "from DisruptionEntity where practiceName = ?1 and resolvedAt is null and id <> ?2", d.practiceName, d.id);
        String label = LABELS.get(d.kind) + ("kvb".equals(by) ? " (durch KVB)" : "");
        status(d.practiceName, open.isEmpty() ? "OPERATIONAL" : "LIMITED", open.isEmpty()
                ? "Störung behoben: " + label
                : "Störung behoben: " + label + ". Weiter offen: " + open.stream().map(o -> LABELS.get(o.kind)).collect(Collectors.joining(", ")));
        return d;
    }

    private void status(String practice, String status, String message) {
        PracticeStatus s = new PracticeStatus();
        s.practiceName = practice;
        s.status = status;
        s.message = message.length() > 255 ? message.substring(0, 254) + "…" : message;
        s.updatedAt = Instant.now();
        entityManager.persist(s);
    }

    private List<Disruption> query(String practice, String state) {
        String st = state == null || state.isBlank() ? "open" : state;
        String filter = switch (st) {
            case "open" -> "resolvedAt is null";
            case "resolved" -> "resolvedAt is not null";
            case "all" -> null;
            default -> throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "state must be open, resolved or all");
        };
        String q = "from DisruptionEntity";
        if (practice != null) q += " where practiceName = ?1";
        if (filter != null) q += (practice == null ? " where " : " and ") + filter;
        q += " order by reportedAt desc";
        List<DisruptionEntity> rows = practice == null
                ? queries.select(DisruptionEntity.class, q)
                : queries.select(DisruptionEntity.class, q, practice);
        return rows.stream().map(DisruptionsResource::dto).toList();
    }

    private DisruptionEntity byId(String raw) {
        Long id = PracticeMessageResource.parseId(raw);
        return id == null ? null : entityManager.find(DisruptionEntity.class, id);
    }

    static Disruption dto(DisruptionEntity d) {
        return new Disruption().id(String.valueOf(d.id)).practiceName(d.practiceName).kind(DisruptionKind.fromValue(d.kind))
                .note(d.note).reportedAt(d.reportedAt).resolvedAt(d.resolvedAt).resolvedBy(d.resolvedBy);
    }
}
