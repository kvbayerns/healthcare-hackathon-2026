package de.kvb.insthealthcom;

import de.kvb.insthealthcom.api.PracticeApi;
import de.kvb.insthealthcom.api.model.AnswerRequest;
import de.kvb.insthealthcom.api.model.MessageType;
import de.kvb.insthealthcom.api.model.PracticeMessage;
import jakarta.transaction.Transactional;
import jakarta.ws.rs.BadRequestException;
import jakarta.ws.rs.NotFoundException;
import jakarta.ws.rs.core.Response;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

/**
 * Practice app side of contracts/openapi.yaml. A practice only ever sees messages addressed to it (or to all).
 * shortcut: identity is the X-Practice-Name header, as agreed in the contract; replace with a per-device token.
 */
public class PracticeMessageResource implements PracticeApi {

    @Override
    public Response listPracticeMessages(String header) {
        String practice = Input.practiceHeader(header);
        List<KvbMessage> messages = KvbMessage.list(
                "select distinct m from KvbMessage m left join m.recipients r where m.audienceAll = true or r = ?1 order by m.sentAt desc",
                practice);
        return Response.ok(messages.stream().map(m -> {
            MessageAnswer a = MessageAnswer.findFor(m.id, practice);
            return new PracticeMessage()
                    .id(String.valueOf(m.id))
                    .type(MessageType.fromValue(m.type))
                    .title(m.title)
                    .body(m.body)
                    .sentAt(m.sentAt)
                    .options(new ArrayList<>(m.options))
                    .answer(a == null ? null : a.answer);
        }).toList()).build();
    }

    @Override
    @Transactional
    public Response answerPracticeMessage(String rawId, String header, AnswerRequest request) {
        String practice = Input.practiceHeader(header);
        KvbMessage message = parseId(rawId) == null ? null : KvbMessage.findById(parseId(rawId));
        if (message == null || !message.isVisibleTo(practice)) {
            throw new NotFoundException(); // same answer for "missing" and "not yours": no probing of other practices' messages
        }
        if (!KvbMessage.SURVEY.equals(message.type)) {
            throw new BadRequestException("only SURVEY messages can be answered");
        }
        String answer = Input.text(request.getAnswer(), "answer", 60, true);
        if (!message.options.contains(answer)) {
            throw new BadRequestException("answer must be one of the survey options");
        }
        MessageAnswer existing = MessageAnswer.findFor(message.id, practice);
        MessageAnswer row = existing != null ? existing : new MessageAnswer();
        row.messageId = message.id;
        row.practiceName = practice;
        row.answer = answer;
        row.answeredAt = Instant.now();
        row.persist();
        return Response.status(existing == null ? Response.Status.CREATED : Response.Status.OK).build();
    }

    static Long parseId(String raw) {
        try {
            return Long.valueOf(raw);
        } catch (NumberFormatException e) {
            return null;
        }
    }
}
