package de.kvb.insthealthcom.web;

import de.kvb.insthealthcom.model.KvbMessage;
import de.kvb.insthealthcom.model.MessageAnswer;
import de.kvb.insthealthcom.repository.Queries;

import org.springframework.web.bind.annotation.RestController;
import org.springframework.beans.factory.annotation.Autowired;
import jakarta.persistence.EntityManager;

import de.kvb.insthealthcom.api.PracticeApi;
import de.kvb.insthealthcom.api.model.AnswerRequest;
import de.kvb.insthealthcom.api.model.MessageType;
import de.kvb.insthealthcom.api.model.PracticeMessage;
import jakarta.transaction.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

/** A practice only ever sees messages addressed to it (or to all). */
@RestController
@Transactional
public class PracticeMessageResource implements PracticeApi {
    @Autowired EntityManager entityManager;
    @Autowired Queries queries;


    @Override
    public ResponseEntity<List<PracticeMessage>> listPracticeMessages(String header) {
        String practice = Input.practiceHeader(header);
        List<KvbMessage> messages = queries.select(KvbMessage.class, "select distinct m from KvbMessage m left join m.recipients r where m.audienceAll = true or r = ?1 order by m.sentAt desc",
                practice);
        return ResponseEntity.ok(messages.stream().map(m -> {
            MessageAnswer a = queries.first(MessageAnswer.class, "from MessageAnswer where messageId = ?1 and practiceName = ?2", m.id, practice);
            return new PracticeMessage()
                    .id(String.valueOf(m.id))
                    .type(MessageType.fromValue(m.type))
                    .title(m.title)
                    .body(m.body)
                    .sentAt(m.sentAt)
                    .options(new ArrayList<>(m.options))
                    .answer(a == null ? null : a.answer);
        }).toList());
    }

    @Override
    public ResponseEntity<Void> answerPracticeMessage(String rawId, AnswerRequest request, String header) {
        String practice = Input.practiceHeader(header);
        Long id = parseId(rawId);
        KvbMessage message = id == null ? null : entityManager.find(KvbMessage.class, id);
        if (message == null || !message.isVisibleTo(practice)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND); // same answer for "missing" and "not yours": no probing of other practices' messages
        }
        if (!KvbMessage.SURVEY.equals(message.type)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "only SURVEY messages can be answered");
        }
        String answer = Input.text(request.getAnswer(), "answer", 60, true);
        if (!message.options.contains(answer)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "answer must be one of the survey options");
        }
        MessageAnswer existing = queries.first(MessageAnswer.class, "from MessageAnswer where messageId = ?1 and practiceName = ?2", message.id, practice);
        MessageAnswer row = existing != null ? existing : new MessageAnswer();
        row.messageId = message.id;
        row.practiceName = practice;
        row.answer = answer;
        row.answeredAt = Instant.now();
        entityManager.persist(row);
        return ResponseEntity.status(existing == null ? HttpStatus.CREATED : HttpStatus.OK).build();
    }

    static Long parseId(String raw) {
        try {
            return Long.valueOf(raw);
        } catch (NumberFormatException e) {
            return null;
        }
    }
}
