package de.kvb.insthealthcom.web;

import de.kvb.insthealthcom.model.KvbNote;
import de.kvb.insthealthcom.repository.Queries;

import org.springframework.web.bind.annotation.RestController;
import org.springframework.beans.factory.annotation.Autowired;
import jakarta.persistence.EntityManager;

import de.kvb.insthealthcom.api.NotesApi;
import de.kvb.insthealthcom.api.model.PracticeNote;
import de.kvb.insthealthcom.api.model.PracticeNoteRequest;
import jakarta.transaction.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.List;

/** Practice → KVB messages (practice and operator OpenAPI contracts). */
@RestController
@Transactional
public class NotesResource implements NotesApi {
    @Autowired EntityManager entityManager;
    @Autowired Queries queries;


    @Override
    @Transactional
    public ResponseEntity<PracticeNote> sendPracticeNote(PracticeNoteRequest request, String header) {
        KvbNote n = new KvbNote();
        n.practiceName = Input.practiceHeader(header);
        n.text = Input.text(request.getText(), "text", 1000, true);
        n.sentAt = Instant.now();
        entityManager.persist(n);
        return ResponseEntity.status(HttpStatus.CREATED).body(dto(n));
    }

    @Override
    public ResponseEntity<List<PracticeNote>> listOwnPracticeNotes(String header) {
        String practice = Input.practiceHeader(header);
        List<KvbNote> own = queries.select(KvbNote.class, "from KvbNote where practiceName = ?1 order by sentAt desc", practice);
        return ResponseEntity.ok(own.stream().map(NotesResource::dto).toList());
    }

    @Override
    public ResponseEntity<List<PracticeNote>> listKvbNotes(Instant since) {
        List<KvbNote> all = since == null ? queries.select(KvbNote.class, "from KvbNote order by sentAt desc") : queries.select(KvbNote.class, "from KvbNote where sentAt > ?1 order by sentAt desc", since);
        return ResponseEntity.ok(all.stream().map(NotesResource::dto).toList());
    }

    @Override
    @Transactional
    public ResponseEntity<Void> markKvbNoteRead(String rawId, String xRequestedWith) {
        Long id = PracticeMessageResource.parseId(rawId);
        KvbNote n = id == null ? null : entityManager.find(KvbNote.class, id);
        if (n == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
        n.readByKvb = true;
        return ResponseEntity.noContent().build();
    }

    static PracticeNote dto(KvbNote n) {
        return new PracticeNote().id(String.valueOf(n.id)).practiceName(n.practiceName).text(n.text).sentAt(n.sentAt).read(n.readByKvb);
    }
}
