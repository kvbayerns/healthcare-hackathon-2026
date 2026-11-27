package de.kvb.insthealthcom;

import io.quarkus.hibernate.orm.panache.PanacheEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Index;
import jakarta.persistence.Table;

import java.time.Instant;

/** A closed period in which no app of a practice checked in (longer than Presence.OFFLINE_AFTER). */
@Entity
@Table(name = "offline_period", indexes = @Index(columnList = "accountId"))
public class OfflinePeriod extends PanacheEntity {

    @Column(nullable = false)
    public Long accountId;

    @Column(nullable = false)
    public Instant fromAt;

    @Column(nullable = false)
    public Instant toAt;
}
