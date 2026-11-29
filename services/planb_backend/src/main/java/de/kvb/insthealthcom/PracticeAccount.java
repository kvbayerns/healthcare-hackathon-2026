package de.kvb.insthealthcom;

import jakarta.persistence.Id;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.SequenceGenerator;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

import java.time.Instant;

/** A practice login issued by the KVB. One account per practice, used on several devices. */
@Entity
@Table(name = "practice_account")
public class PracticeAccount {
    @Id
    @GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "practice_account_generator")
    @SequenceGenerator(name = "practice_account_generator", sequenceName = "practice_account_seq", allocationSize = 50)
    public Long id;


    @Column(nullable = false, unique = true, length = 40)
    public String username;

    @Column(nullable = false, length = 200)
    public String practiceName;

    /** PBKDF2 hash, see {@link Passwords}. The password itself is never stored. */
    @Column(nullable = false, length = 200)
    public String passwordHash;

    @Column(nullable = false)
    public boolean blocked;

    @Column(nullable = false)
    public Instant createdAt = Instant.now();

    /** Last time an app of this practice checked in; null = never signed in. See {@link Presence}. */
    public Instant lastSeenAt;

}
