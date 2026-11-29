package de.kvb.insthealthcom.web;

import de.kvb.insthealthcom.model.KvbMessage;
import de.kvb.insthealthcom.model.MessageAnswer;
import de.kvb.insthealthcom.repository.Queries;

import org.springframework.web.bind.annotation.RestController;
import org.springframework.beans.factory.annotation.Autowired;
import jakarta.persistence.EntityManager;

import de.kvb.insthealthcom.api.KvbApi;
import de.kvb.insthealthcom.api.model.AnswerReport;
import de.kvb.insthealthcom.api.model.AnswerRow;
import de.kvb.insthealthcom.api.model.CreateMessageRequest;
import de.kvb.insthealthcom.api.model.MessageSummary;
import de.kvb.insthealthcom.api.model.MessageType;
import de.kvb.insthealthcom.api.model.Target;
import jakarta.transaction.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Operator API: send messages/surveys and read the answers. */
@RestController
@Transactional
public class KvbMessageResource implements KvbApi {
    @Autowired EntityManager entityManager;
    @Autowired Queries queries;


    @Override
    @Transactional
    public ResponseEntity<MessageSummary> createKvbMessage(String xRequestedWith, CreateMessageRequest req) {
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
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "a SURVEY needs 2 to 6 distinct options");
        }
        if (KvbMessage.INFO.equals(m.type) && !clean.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "INFO messages have no options");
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
        entityManager.persist(m);
        return ResponseEntity.status(HttpStatus.CREATED).body(summary(m));
    }

    @Override
    public ResponseEntity<List<MessageSummary>> listKvbMessages() {
        List<KvbMessage> all = queries.select(KvbMessage.class, "from KvbMessage order by sentAt desc");
        return ResponseEntity.ok(all.stream().map(this::summary).toList());
    }

    @Override
    public ResponseEntity<AnswerReport> getKvbMessageAnswers(String rawId) {
        Long id = PracticeMessageResource.parseId(rawId);
        KvbMessage m = id == null ? null : entityManager.find(KvbMessage.class, id);
        if (m == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
        List<MessageAnswer> rows = queries.select(MessageAnswer.class, "from MessageAnswer where messageId = ?1 order by answeredAt desc", m.id);
        Map<String, Long> counts = new LinkedHashMap<>();
        m.options.forEach(o -> counts.put(o, 0L));
        rows.forEach(a -> counts.merge(a.answer, 1L, Long::sum));
        Set<String> answered = new LinkedHashSet<>();
        rows.forEach(a -> answered.add(a.practiceName));
        // "No response" is only knowable for a fixed recipient list; for "all" there is no denominator.
        List<String> pending = m.audienceAll ? null : m.recipients.stream().filter(r -> !answered.contains(r)).toList();
        return ResponseEntity.ok(new AnswerReport()
                .id(String.valueOf(m.id))
                .recipients(m.audienceAll ? null : m.recipients.size())
                .answered((long) rows.size())
                .counts(counts)
                .answers(rows.stream()
                        .map(a -> new AnswerRow().practiceName(a.practiceName).answer(a.answer).answeredAt(a.answeredAt))
                        .toList())
                .pending(pending));
    }

    MessageSummary summary(KvbMessage m) {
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
                .answered(queries.count("select count(e) from MessageAnswer e where messageId = ?1", m.id))
                .target(t);
    }
}
