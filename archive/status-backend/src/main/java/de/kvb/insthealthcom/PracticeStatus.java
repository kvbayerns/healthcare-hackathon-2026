package de.kvb.insthealthcom;

import io.quarkus.hibernate.orm.panache.PanacheEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "practice_status")
public class PracticeStatus extends PanacheEntity {

    @Column(nullable = false)
    public String practiceName;

    @Column(nullable = false)
    public String status; // e.g. OPERATIONAL, LIMITED, CLOSED

    public String message;

    @Column(nullable = false)
    public Instant updatedAt = Instant.now();
}
