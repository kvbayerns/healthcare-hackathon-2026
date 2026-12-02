package de.kvb.insthealthcom.model;

import jakarta.persistence.Id;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.SequenceGenerator;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

import java.time.Instant;

/** One token per signed-in device. Only the SHA-256 of the token is stored. */
@Entity
@Table(name = "device_token")
public class DeviceToken {
    @Id
    @GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "device_token_generator")
    @SequenceGenerator(name = "device_token_generator", sequenceName = "device_token_seq", allocationSize = 50)
    public Long id;


    @Column(nullable = false, unique = true, length = 64)
    public String tokenHash;

    @Column(nullable = false)
    public Long accountId;

    @Column(length = 80)
    public String deviceName;

    @Column(nullable = false)
    public Instant createdAt = Instant.now();

    public Instant lastSeenAt;

    /** Set by logout or by the KVB; a revoked token answers 401 forever (no automatic expiry, G4). */
    public Instant revokedAt;

}
