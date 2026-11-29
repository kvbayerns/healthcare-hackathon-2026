package de.kvb.insthealthcom.web;

import de.kvb.insthealthcom.model.DeviceToken;
import de.kvb.insthealthcom.model.PracticeAccount;
import de.kvb.insthealthcom.repository.Queries;

import jakarta.persistence.EntityManager;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;
import jakarta.transaction.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;

/** Resolves a device token to its practice. Also used by /auth/me. */
@Component
public class TokenLookup {
    @Autowired EntityManager entityManager;
    @Autowired Queries queries;
    @Autowired Clock clock;

    /** Logins from before presence tracking: take "last seen" from their newest device token. */
    @EventListener(ApplicationReadyEvent.class)
    @Transactional
    public void backfillLastSeen() {
        entityManager.createQuery("update PracticeAccount a set a.lastSeenAt = (select max(t.lastSeenAt) from DeviceToken t where t.accountId = a.id) where a.lastSeenAt is null").executeUpdate();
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
        DeviceToken t = queries.first(DeviceToken.class, "from DeviceToken where tokenHash = ?1 and revokedAt is null", Passwords.sha256(token));
        if (t == null) {
            return null;
        }
        PracticeAccount account = entityManager.find(PracticeAccount.class, t.accountId);
        if (account == null || account.blocked) {
            return null;
        }
        Instant now = clock.instant();
        Presence.seen(account, entityManager, now);
        // Keep "last seen" cheap: at most one write per token per minute.
        if (t.lastSeenAt == null || t.lastSeenAt.isBefore(now.minus(1, ChronoUnit.MINUTES))) {
            t.lastSeenAt = now;
        }
        return account;
    }
}
