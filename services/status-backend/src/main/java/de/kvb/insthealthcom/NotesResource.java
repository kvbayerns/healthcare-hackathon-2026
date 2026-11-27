package de.kvb.insthealthcom;

import de.kvb.insthealthcom.api.NotesApi;
import de.kvb.insthealthcom.api.model.PracticeNote;
import de.kvb.insthealthcom.api.model.PracticeNoteRequest;
import jakarta.transaction.Transactional;
import jakarta.ws.rs.NotFoundException;
import jakarta.ws.rs.core.Response;

import java.time.Instant;
import java.util.List;

/**
 * Practice → KVB messages (contracts/openapi.yaml, tag "notes").
 * shortcut: like the other practice endpoints, identity is the X-Practice-Name header until tokens exist.
 */
public class NotesResource implements NotesApi {

    @Override
    @Transactional
    public Response sendPracticeNote(String header, PracticeNoteRequest request) {
        KvbNote n = new KvbNote();
        n.practiceName = Input.practiceHeader(header);
        n.text = Input.text(request.getText(), "text", 1000, true);
        n.sentAt = Instant.now();
        n.persist();
        return Response.status(Response.Status.CREATED).entity(dto(n)).build();
    }

    @Override
    public Response listOwnPracticeNotes(String header) {
        String practice = Input.practiceHeader(header);
        List<KvbNote> own = KvbNote.list("practiceName = ?1 order by sentAt desc", practice);
        return Response.ok(own.stream().map(NotesResource::dto).toList()).build();
    }

    @Override
    public Response listKvbNotes(Instant since) {
        List<KvbNote> all = since == null ? KvbNote.list("order by sentAt desc") : KvbNote.list("sentAt > ?1 order by sentAt desc", since);
        return Response.ok(all.stream().map(NotesResource::dto).toList()).build();
    }

    @Override
    @Transactional
    public Response markKvbNoteRead(String rawId) {
        Long id = PracticeMessageResource.parseId(rawId);
        KvbNote n = id == null ? null : KvbNote.findById(id);
        if (n == null) {
            throw new NotFoundException();
        }
        n.readByKvb = true;
        return Response.noContent().build();
    }

    static PracticeNote dto(KvbNote n) {
        return new PracticeNote().id(String.valueOf(n.id)).practiceName(n.practiceName).text(n.text).sentAt(n.sentAt).read(n.readByKvb);
    }
}
