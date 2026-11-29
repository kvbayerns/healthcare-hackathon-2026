package de.kvb.insthealthcom;

import jakarta.persistence.Id;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.SequenceGenerator;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Index;
import jakarta.persistence.Table;

import java.time.Instant;

/** A closed period in which no app of a practice checked in (longer than Presence.OFFLINE_AFTER). */
@Entity
@Table(name = "offline_period", indexes = @Index(columnList = "accountId"))
public class OfflinePeriod {
    @Id
    @GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "offline_period_generator")
    @SequenceGenerator(name = "offline_period_generator", sequenceName = "offline_period_seq", allocationSize = 50)
    public Long id;


    @Column(nullable = false)
    public Long accountId;

    @Column(nullable = false)
    public Instant fromAt;

    @Column(nullable = false)
    public Instant toAt;
}
