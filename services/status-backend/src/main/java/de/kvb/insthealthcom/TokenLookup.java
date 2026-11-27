package de.kvb.insthealthcom;

import io.quarkus.runtime.StartupEvent;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.event.Observes;
import jakarta.transaction.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;

/** Resolves a device token to its practice. Also used by /auth/me. */
@ApplicationScoped
public class TokenLookup {

    /** Logins from before presence tracking: take "last seen" from their newest device token. */
    @Transactional
    void backfillLastSeen(@Observes StartupEvent ev) {
        PracticeAccount.getEntityManager().createQuery("update PracticeAccount a set a.lastSeenAt = (select max(t.lastSeenAt) from DeviceToken t where t.accountId = a.id) where a.lastSeenAt is null").executeUpdate();
    }

    @Transactional
    public String practiceFor(String token) {
        PracticeAccount account = accountFor(token);
        return account == null ? null : account.practiceName;
    }

    @Transactional
    public PracticeAccount accountFor(String token) {
        if (token == null || token.isBlank() || token.length() > 200) {
            return null;
        }
        DeviceToken t = DeviceToken.active(Passwords.sha256(token));
        if (t == null) {
            return null;
        }
        PracticeAccount account = PracticeAccount.findById(t.accountId);
        if (account == null || account.blocked) {
            return null;
        }
        Presence.seen(account);
        // Keep "last seen" cheap: at most one write per token per minute.
        Instant now = Instant.now();
        if (t.lastSeenAt == null || t.lastSeenAt.isBefore(now.minus(1, ChronoUnit.MINUTES))) {
            t.lastSeenAt = now;
        }
        return account;
    }
}
