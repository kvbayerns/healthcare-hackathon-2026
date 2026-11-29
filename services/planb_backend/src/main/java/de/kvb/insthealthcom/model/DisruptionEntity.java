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

/** A disruption reported by a practice; shared by all its devices and visible to the KVB (requirements S1-S5). */
@Entity
@Table(name = "disruption", uniqueConstraints = @UniqueConstraint(columnNames = {"practiceName", "clientId"}))
public class DisruptionEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "disruption_generator")
    @SequenceGenerator(name = "disruption_generator", sequenceName = "disruption_seq", allocationSize = 50)
    public Long id;


    @Column(nullable = false, length = 200)
    public String practiceName;

    /** Wire key: flood, power, storm, fire, epidemic, comms, chemical, defence, other. */
    @Column(nullable = false, length = 20)
    public String kind;

    @Column(length = 200)
    public String note;

    /** Device-generated id, so an offline retry is not counted twice (S5). */
    @Column(length = 80)
    public String clientId;

    @Column(nullable = false)
    public Instant reportedAt = Instant.now();

    public Instant resolvedAt;

    /** "practice" or "kvb". */
    @Column(length = 10)
    public String resolvedBy;
}
