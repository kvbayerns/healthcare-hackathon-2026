package de.kvb.insthealthcom.model;

import jakarta.persistence.Id;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.SequenceGenerator;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "practice_status")
public class PracticeStatus {
    @Id
    @GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "practice_status_generator")
    @SequenceGenerator(name = "practice_status_generator", sequenceName = "practice_status_seq", allocationSize = 50)
    public Long id;


    @Column(nullable = false)
    public String practiceName;

    @Column(nullable = false)
    public String status; // e.g. OPERATIONAL, LIMITED, CLOSED

    public String message;

    @Column(nullable = false)
    public Instant updatedAt = Instant.now();
}
