package de.kvb.insthealthcom;

import de.kvb.insthealthcom.api.DisruptionsApi;
import de.kvb.insthealthcom.api.model.Disruption;
import de.kvb.insthealthcom.api.model.DisruptionKind;
import de.kvb.insthealthcom.api.model.ReportDisruptionRequest;
import jakarta.transaction.Transactional;
import jakarta.ws.rs.BadRequestException;
import jakarta.ws.rs.NotFoundException;
import jakarta.ws.rs.core.Response;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * Server-stored disruptions (practice and operator OpenAPI contracts). Every change also writes the practice status line
 * the app wrote before ("Störung: …" / "Störung behoben: …"), so the dashboard's status-based views keep working.
 */
public class DisruptionsResource implements DisruptionsApi {

    /** German labels, identical to the app and to the dashboard's incident types. */
    static final Map<String, String> LABELS = Map.of("flood", "Hochwasser", "power", "Stromausfall", "storm", "Unwetter",
            "fire", "Waldbrand", "epidemic", "Epidemie", "comms", "Telefon-/Internetausfall", "chemical", "Chemieunfall",
            "defence", "Zivilschutz / Krieg", "other", "Sonstiges");

    @Override
    public Response listOwnDisruptions(String header, String state) {
        String practice = Input.practiceHeader(header);
        return Response.ok(query("practiceName = ?1", state, practice)).build();
    }

    @Override
    public Response listKvbDisruptions(String state) {
        return Response.ok(query(null, state)).build();
    }

    @Override
    @Transactional
    public Response reportDisruption(ReportDisruptionRequest req, String header) {
        String practice = Input.practiceHeader(header);
        String clientId = Input.text(req.getClientId(), "clientId", 80, false);
        if (clientId != null) {
            DisruptionEntity existing = DisruptionEntity.find("practiceName = ?1 and clientId = ?2", practice, clientId).firstResult();
            if (existing != null) {
                return Response.status(Response.Status.CREATED).entity(dto(existing)).build(); // offline retry: same answer, no duplicate
            }
        }
        DisruptionEntity d = new DisruptionEntity();
        d.practiceName = practice;
        d.kind = req.getKind().toString();
        d.note = Input.text(req.getNote(), "note", 200, false);
        d.clientId = clientId;
        d.reportedAt = Instant.now();
        d.persist();
        status(practice, "LIMITED", "Störung: " + LABELS.get(d.kind) + (d.note == null ? "" : " – " + d.note));
        return Response.status(Response.Status.CREATED).entity(dto(d)).build();
    }

    @Override
    @Transactional
    public Response resolveOwnDisruption(String rawId, String header) {
        String practice = Input.practiceHeader(header);
        DisruptionEntity d = byId(rawId);
        if (d == null || !d.practiceName.equals(practice)) {
            throw new NotFoundException(); // also for another practice's disruption: nothing to probe
        }
        return Response.ok(dto(resolve(d, "practice"))).build();
    }

    @Override
    @Transactional
    public Response resolveKvbDisruption(String rawId) {
        DisruptionEntity d = byId(rawId);
        if (d == null) {
            throw new NotFoundException();
        }
        return Response.ok(dto(resolve(d, "kvb"))).build();
    }

    /** Same rule as the app: OPERATIONAL when nothing is open any more, otherwise LIMITED with what is still open. */
    private static DisruptionEntity resolve(DisruptionEntity d, String by) {
        if (d.resolvedAt != null) {
            return d; // idempotent
        }
        d.resolvedAt = Instant.now();
        d.resolvedBy = by;
        List<DisruptionEntity> open = DisruptionEntity.list("practiceName = ?1 and resolvedAt is null and id <> ?2", d.practiceName, d.id);
        String label = LABELS.get(d.kind) + ("kvb".equals(by) ? " (durch KVB)" : "");
        status(d.practiceName, open.isEmpty() ? "OPERATIONAL" : "LIMITED", open.isEmpty()
                ? "Störung behoben: " + label
                : "Störung behoben: " + label + ". Weiter offen: " + open.stream().map(o -> LABELS.get(o.kind)).collect(Collectors.joining(", ")));
        return d;
    }

    private static void status(String practice, String status, String message) {
        PracticeStatus s = new PracticeStatus();
        s.practiceName = practice;
        s.status = status;
        s.message = message.length() > 255 ? message.substring(0, 254) + "…" : message;
        s.updatedAt = Instant.now();
        s.persist();
    }

    private static List<Disruption> query(String where, String state, Object... params) {
        String st = state == null || state.isBlank() ? "open" : state;
        String filter = switch (st) {
            case "open" -> "resolvedAt is null";
            case "resolved" -> "resolvedAt is not null";
            case "all" -> null;
            default -> throw new BadRequestException("state must be open, resolved or all");
        };
        String q = String.join(" and ", java.util.stream.Stream.of(where, filter).filter(java.util.Objects::nonNull).toList());
        List<DisruptionEntity> rows = q.isEmpty() ? DisruptionEntity.list("order by reportedAt desc") : DisruptionEntity.list(q + " order by reportedAt desc", params);
        return rows.stream().map(DisruptionsResource::dto).toList();
    }

    private static DisruptionEntity byId(String raw) {
        Long id = PracticeMessageResource.parseId(raw);
        return id == null ? null : DisruptionEntity.findById(id);
    }

    static Disruption dto(DisruptionEntity d) {
        return new Disruption().id(String.valueOf(d.id)).practiceName(d.practiceName).kind(DisruptionKind.fromValue(d.kind))
                .note(d.note).reportedAt(d.reportedAt).resolvedAt(d.resolvedAt).resolvedBy(d.resolvedBy);
    }
}
