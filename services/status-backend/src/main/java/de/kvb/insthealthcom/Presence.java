package de.kvb.insthealthcom;

import java.time.Duration;
import java.time.Instant;

/** Online/offline of a practice, derived from its apps checking in (the app polls every 5 s while open). */
final class Presence {

    /** Silence longer than this counts as offline (allows for brief signal loss and network switches). */
    static final Duration OFFLINE_AFTER = Duration.ofMinutes(3);
    /** Write "last seen" at most this often, so 5-second polling does not write on every call. */
    private static final Duration WRITE_EVERY = Duration.ofSeconds(30);

    private Presence() {
    }

    /** Call inside a transaction whenever an app of this practice proves it is reachable. */
    static void seen(PracticeAccount a) {
        Instant now = Instant.now();
        if (a.lastSeenAt != null && Duration.between(a.lastSeenAt, now).compareTo(OFFLINE_AFTER) > 0) {
            OfflinePeriod p = new OfflinePeriod();
            p.accountId = a.id;
            p.fromAt = a.lastSeenAt;
            p.toAt = now;
            p.persist();
        }
        if (a.lastSeenAt == null || Duration.between(a.lastSeenAt, now).compareTo(WRITE_EVERY) > 0) {
            a.lastSeenAt = now;
        }
    }

    static boolean online(PracticeAccount a) {
        return a.lastSeenAt != null && Duration.between(a.lastSeenAt, Instant.now()).compareTo(OFFLINE_AFTER) <= 0;
    }
}
