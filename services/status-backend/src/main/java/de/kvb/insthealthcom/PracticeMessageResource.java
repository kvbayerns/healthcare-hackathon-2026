package de.kvb.insthealthcom;

import jakarta.transaction.Transactional;
import jakarta.ws.rs.BadRequestException;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.HeaderParam;
import jakarta.ws.rs.NotFoundException;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;

import java.time.Instant;
import java.util.List;

/**
 * Practice app side of contracts/mobile-api.md. A practice only ever sees messages addressed to it (or to all).
 * shortcut: identity is the X-Practice-Name header, as agreed in the contract; replace with a per-device token.
 */
@Path("/api/practice/messages")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
public class PracticeMessageResource {

    public record PracticeMessage(String id, String type, String title, String body, Instant sentAt,
                                  List<String> options, String answer) {
    }

    public record AnswerRequest(String answer) {
    }

    @GET
    public List<PracticeMessage> inbox(@HeaderParam("X-Practice-Name") String header) {
        String practice = Input.practiceHeader(header);
        List<KvbMessage> messages = KvbMessage.list(
                "select distinct m from KvbMessage m left join m.recipients r where m.audienceAll = true or r = ?1 order by m.sentAt desc",
                practice);
        return messages.stream().map(m -> {
            MessageAnswer a = MessageAnswer.findFor(m.id, practice);
            return new PracticeMessage(String.valueOf(m.id), m.type, m.title, m.body, m.sentAt, List.copyOf(m.options),
                    a == null ? null : a.answer);
        }).toList();
    }

    @POST
    @Path("/{id}/answers")
    @Transactional
    public Response answer(@HeaderParam("X-Practice-Name") String header, @PathParam("id") String rawId, AnswerRequest request) {
        String practice = Input.practiceHeader(header);
        KvbMessage message = parseId(rawId) == null ? null : KvbMessage.findById(parseId(rawId));
        if (message == null || !message.isVisibleTo(practice)) {
            throw new NotFoundException(); // same answer for "missing" and "not yours": no probing of other practices' messages
        }
        if (!KvbMessage.SURVEY.equals(message.type)) {
            throw new BadRequestException("only SURVEY messages can be answered");
        }
        String answer = Input.text(request == null ? null : request.answer(), "answer", 60, true);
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
