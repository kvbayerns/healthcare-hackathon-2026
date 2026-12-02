package de.kvb.insthealthcom.model;

import jakarta.persistence.Id;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.SequenceGenerator;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

import java.time.Instant;

/** One answer per practice per survey; re-answering replaces it (all devices of the practice share it). */
@Entity
@Table(name = "message_answer", uniqueConstraints = @UniqueConstraint(columnNames = {"messageId", "practiceName"}))
public class MessageAnswer {
    @Id
    @GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "message_answer_generator")
    @SequenceGenerator(name = "message_answer_generator", sequenceName = "message_answer_seq", allocationSize = 50)
    public Long id;


    @Column(nullable = false)
    public Long messageId;

    @Column(nullable = false, length = 200)
    public String practiceName;

    @Column(nullable = false, length = 60)
    public String answer;

    @Column(nullable = false)
    public Instant answeredAt = Instant.now();

}
