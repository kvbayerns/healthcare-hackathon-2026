package de.kvb.insthealthcom;

import de.kvb.insthealthcom.api.KvbApi;
import de.kvb.insthealthcom.api.model.AnswerReport;
import de.kvb.insthealthcom.api.model.AnswerRow;
import de.kvb.insthealthcom.api.model.CreateMessageRequest;
import de.kvb.insthealthcom.api.model.MessageSummary;
import de.kvb.insthealthcom.api.model.MessageType;
import de.kvb.insthealthcom.api.model.Target;
import jakarta.transaction.Transactional;
import jakarta.ws.rs.BadRequestException;
import jakarta.ws.rs.NotFoundException;
import jakarta.ws.rs.core.Response;

import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * KVB dashboard side of contracts/openapi.yaml: send messages/surveys and read the answers.
 * shortcut: no authentication yet (contract: "Authentifizierung kommt später"); must be KVB-only once tokens exist.
 */
public class KvbMessageResource implements KvbApi {

    @Override
    @Transactional
    public Response createKvbMessage(CreateMessageRequest req) {
        KvbMessage m = new KvbMessage();
        m.type = req.getType().toString();
        m.title = Input.text(req.getTitle(), "title", 120, true);
        m.body = Input.text(req.getBody(), "body", 2000, false);
        List<String> options = req.getOptions() == null ? List.of() : req.getOptions();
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
        if (req.getRecipients() == null) {
            m.audienceAll = true;
        } else {
            for (String r : req.getRecipients()) {
                m.recipients.add(Input.text(r, "recipient", Input.NAME_MAX, true));
            }
        }
        Target t = req.getTarget();
        if (t != null) {
            m.targetLat = t.getLat();
            m.targetLon = t.getLon();
            m.targetRadiusKm = t.getRadiusKm();
            m.targetLabel = Input.text(t.getLabel(), "target.label", 120, false);
        }
        m.sentAt = Instant.now();
        m.persist();
        return Response.status(Response.Status.CREATED).entity(summary(m)).build();
    }

    @Override
    public Response listKvbMessages() {
        List<KvbMessage> all = KvbMessage.list("order by sentAt desc");
        return Response.ok(all.stream().map(KvbMessageResource::summary).toList()).build();
    }

    @Override
    public Response getKvbMessageAnswers(String rawId) {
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
        return Response.ok(new AnswerReport()
                .id(String.valueOf(m.id))
                .recipients(m.audienceAll ? null : m.recipients.size())
                .answered((long) rows.size())
                .counts(counts)
                .answers(rows.stream()
                        .map(a -> new AnswerRow().practiceName(a.practiceName).answer(a.answer).answeredAt(a.answeredAt))
                        .toList())
                .pending(pending)).build();
    }

    static MessageSummary summary(KvbMessage m) {
        Target t = m.targetLat == null ? null
                : new Target().lat(m.targetLat).lon(m.targetLon).radiusKm(m.targetRadiusKm).label(m.targetLabel);
        return new MessageSummary()
                .id(String.valueOf(m.id))
                .type(MessageType.fromValue(m.type))
                .title(m.title)
                .body(m.body)
                .sentAt(m.sentAt)
                .options(new ArrayList<>(m.options))
                .recipients(m.audienceAll ? null : m.recipients.size())
                .answered(MessageAnswer.count("messageId", m.id))
                .target(t);
    }
}
