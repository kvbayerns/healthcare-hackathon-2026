package de.kvb.insthealthcom;

import io.quarkus.hibernate.orm.panache.PanacheEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

import java.time.Instant;
import java.util.List;

/** One answer per practice per survey; re-answering replaces it (all devices of the practice share it). */
@Entity
@Table(name = "message_answer", uniqueConstraints = @UniqueConstraint(columnNames = {"messageId", "practiceName"}))
public class MessageAnswer extends PanacheEntity {

    @Column(nullable = false)
    public Long messageId;

    @Column(nullable = false, length = 200)
    public String practiceName;

    @Column(nullable = false, length = 60)
    public String answer;

    @Column(nullable = false)
    public Instant answeredAt = Instant.now();

    public static MessageAnswer findFor(Long messageId, String practiceName) {
        return find("messageId = ?1 and practiceName = ?2", messageId, practiceName).firstResult();
    }

    public static List<MessageAnswer> forMessage(Long messageId) {
        return list("messageId = ?1 order by answeredAt desc", messageId);
    }
}
