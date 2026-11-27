package de.kvb.insthealthcom;

import jakarta.transaction.Transactional;
import jakarta.ws.rs.BadRequestException;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.NotFoundException;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;

import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * KVB dashboard side of contracts/mobile-api.md: send messages/surveys and read the answers.
 * shortcut: no authentication yet (contract: "Authentifizierung kommt später"); must be KVB-only once tokens exist.
 */
@Path("/api/kvb/messages")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
public class KvbMessageResource {

    static final int MAX_RECIPIENTS = 20_000;

    public record Target(Double lat, Double lon, Double radiusKm, String label) {
    }

    public record CreateMessage(String type, String title, String body, List<String> options, List<String> recipients,
                                Target target) {
    }

    public record MessageSummary(String id, String type, String title, String body, Instant sentAt, List<String> options,
                                 Integer recipients, long answered, Target target) {
    }

    public record AnswerRow(String practiceName, String answer, Instant answeredAt) {
    }

    public record AnswerReport(String id, Integer recipients, long answered, Map<String, Long> counts,
                               List<AnswerRow> answers, List<String> pending) {
    }

    @POST
    @Transactional
    public Response create(CreateMessage req) {
        if (req == null) {
            throw new BadRequestException("body is required");
        }
        KvbMessage m = new KvbMessage();
        m.type = req.type() == null ? null : req.type().strip().toUpperCase();
        if (!KvbMessage.INFO.equals(m.type) && !KvbMessage.SURVEY.equals(m.type)) {
            throw new BadRequestException("type must be INFO or SURVEY");
        }
        m.title = Input.text(req.title(), "title", 120, true);
        m.body = Input.text(req.body(), "body", 2000, false);
        List<String> options = req.options() == null ? List.of() : req.options();
        Set<String> clean = new LinkedHashSet<>();
        for (String o : options) {
            clean.add(Input.text(o, "option", 60, true));
        }
        if (KvbMessage.SURVEY.equals(m.type) && (clean.size() < 2 || clean.size() > 6 || clean.size() != options.size())) {
            throw new BadRequestException("a SURVEY needs 2 to 6 distinct options");
        }
        if (KvbMessage.INFO.equals(m.type) && !clean.isEmpty()) {
            throw new BadRequestException("INFO messages have no options");
        }
        m.options = new ArrayList<>(clean);
        if (req.recipients() == null) {
            m.audienceAll = true;
        } else {
            if (req.recipients().isEmpty() || req.recipients().size() > MAX_RECIPIENTS) {
                throw new BadRequestException("recipients must contain 1 to " + MAX_RECIPIENTS + " practice names (omit it to send to all)");
            }
            for (String r : req.recipients()) {
                m.recipients.add(Input.text(r, "recipient", Input.NAME_MAX, true));
            }
        }
        Target t = req.target();
        if (t != null) {
            if (t.lat() == null || t.lon() == null || t.radiusKm() == null
                    || Math.abs(t.lat()) > 90 || Math.abs(t.lon()) > 180 || !(t.radiusKm() > 0 && t.radiusKm() <= 500)) {
                throw new BadRequestException("target needs lat, lon and 0 < radiusKm <= 500");
            }
            m.targetLat = t.lat();
            m.targetLon = t.lon();
            m.targetRadiusKm = t.radiusKm();
            m.targetLabel = Input.text(t.label(), "target.label", 120, false);
        }
        m.sentAt = Instant.now();
        m.persist();
        return Response.status(Response.Status.CREATED).entity(summary(m)).build();
    }

    @GET
    public List<MessageSummary> list() {
        List<KvbMessage> all = KvbMessage.list("order by sentAt desc");
        return all.stream().map(KvbMessageResource::summary).toList();
    }

    @GET
    @Path("/{id}/answers")
    public AnswerReport answers(@PathParam("id") String rawId) {
        Long id = PracticeMessageResource.parseId(rawId);
        KvbMessage m = id == null ? null : KvbMessage.findById(id);
        if (m == null) {
            throw new NotFoundException();
        }
        List<MessageAnswer> rows = MessageAnswer.forMessage(m.id);
        Map<String, Long> counts = new LinkedHashMap<>();
        m.options.forEach(o -> counts.put(o, 0L));
        rows.forEach(a -> counts.merge(a.answer, 1L, Long::sum));
        Set<String> answered = new LinkedHashSet<>();
        rows.forEach(a -> answered.add(a.practiceName));
        // "No response" is only knowable for a fixed recipient list; for "all" there is no denominator.
        List<String> pending = m.audienceAll ? null : m.recipients.stream().filter(r -> !answered.contains(r)).toList();
        return new AnswerReport(String.valueOf(m.id), m.audienceAll ? null : m.recipients.size(), rows.size(), counts,
                rows.stream().map(a -> new AnswerRow(a.practiceName, a.answer, a.answeredAt)).toList(), pending);
    }

    static MessageSummary summary(KvbMessage m) {
        Target t = m.targetLat == null ? null : new Target(m.targetLat, m.targetLon, m.targetRadiusKm, m.targetLabel);
        return new MessageSummary(String.valueOf(m.id), m.type, m.title, m.body, m.sentAt, List.copyOf(m.options),
                m.audienceAll ? null : m.recipients.size(), MessageAnswer.count("messageId", m.id), t);
    }
}
