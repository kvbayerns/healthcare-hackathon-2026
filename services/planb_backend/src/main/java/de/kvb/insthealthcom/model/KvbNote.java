package de.kvb.insthealthcom.model;

import jakarta.persistence.Id;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.SequenceGenerator;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

import java.time.Instant;

/** A free-text message from a practice to the KVB (dashboard notification area). */
@Entity
@Table(name = "kvb_note")
public class KvbNote {
    @Id
    @GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "kvb_note_generator")
    @SequenceGenerator(name = "kvb_note_generator", sequenceName = "kvb_note_seq", allocationSize = 50)
    public Long id;


    @Column(nullable = false, length = 200)
    public String practiceName;

    @Column(nullable = false, length = 1000)
    public String text;

    @Column(nullable = false)
    public Instant sentAt = Instant.now();

    @Column(nullable = false)
    public boolean readByKvb;
}
