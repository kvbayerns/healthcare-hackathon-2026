package de.kvb.insthealthcom.web;

import de.kvb.insthealthcom.model.DeviceToken;
import de.kvb.insthealthcom.model.PracticeAccount;
import de.kvb.insthealthcom.repository.Queries;

import org.springframework.web.bind.annotation.RestController;
import org.springframework.beans.factory.annotation.Autowired;
import jakarta.persistence.EntityManager;

import de.kvb.insthealthcom.api.AuthApi;
import de.kvb.insthealthcom.api.model.AuthUser;
import de.kvb.insthealthcom.api.model.LoginRequest;
import de.kvb.insthealthcom.api.model.LoginResponse;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.persistence.LockModeType;
import jakarta.transaction.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.jboss.logging.Logger;

import java.time.Clock;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/** Practice login in the format of the Flutter app's HttpAuthService (practice OpenAPI contract, tag auth). */
@RestController
@Transactional
public class AuthResource implements AuthApi {
    @Autowired EntityManager entityManager;
    @Autowired Queries queries;
    @Autowired Clock clock;


    private static final Logger LOG = Logger.getLogger(AuthResource.class);
    private static final int MAX_FAILS = 5;
    private static final long WINDOW_MS = 5 * 60_000;
    /** Brute-force brake per client address (in memory, resets on restart). */
    static final Map<String, Deque<Long>> FAILS = new ConcurrentHashMap<>();

    @Autowired HttpServletRequest http;

    @Autowired
    TokenLookup tokens;

    @Override
    @Transactional
    public ResponseEntity<LoginResponse> login(LoginRequest req) {
        String ip = http.getRemoteAddr() == null ? "?" : http.getRemoteAddr();
        if (recentFails(ip) >= MAX_FAILS) {
            LOG.warn("Practice login throttled");
            return ResponseEntity.status(429).build();
        }
        String username = req.getUsername() == null ? "" : req.getUsername().strip().toLowerCase();
        PracticeAccount account = username.isEmpty() ? null : queries.first(PracticeAccount.class, "from PracticeAccount where username = ?1", username);
        boolean ok = account != null && req.getPassword() != null && Passwords.matches(req.getPassword(), account.passwordHash);
        if (!ok || account.blocked) {
            Deque<Long> failures = FAILS.computeIfAbsent(ip, k -> new ArrayDeque<>());
            synchronized (failures) { failures.add(System.currentTimeMillis()); }
            LOG.warn("Practice login rejected");
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        if (Passwords.needsRehash(account.passwordHash)) {
            String verifiedHash = account.passwordHash;
            // Re-read under a write lock so migration does not overwrite a concurrent password reset or upgrade.
            entityManager.refresh(account, LockModeType.PESSIMISTIC_WRITE);
            if (!account.blocked && verifiedHash.equals(account.passwordHash)) {
                account.passwordHash = Passwords.hash(req.getPassword());
            }
        }
        FAILS.remove(ip);
        Instant now = clock.instant();
        Presence.seen(account, entityManager, now);
        String token = Passwords.token();
        DeviceToken t = new DeviceToken();
        t.tokenHash = Passwords.sha256(token);
        t.accountId = account.id;
        t.deviceName = Input.text(req.getDeviceName(), "deviceName", 80, false);
        t.createdAt = now;
        t.lastSeenAt = t.createdAt;
        entityManager.persist(t);
        // No expiresIn: a token stays valid until logout or a KVB block (requirement G4).
        return ResponseEntity.ok(new LoginResponse().accessToken(token).user(user(account)));
    }

    @Override
    public ResponseEntity<AuthUser> me() {
        PracticeAccount account = tokens.accountFor(bearer(http.getHeader("Authorization")));
        return account == null ? ResponseEntity.status(HttpStatus.UNAUTHORIZED).build() : ResponseEntity.ok(user(account));
    }

    @Override
    @Transactional
    public ResponseEntity<Void> logout() {
        String token = bearer(http.getHeader("Authorization"));
        DeviceToken t = token == null ? null : queries.first(DeviceToken.class, "from DeviceToken where tokenHash = ?1 and revokedAt is null", Passwords.sha256(token));
        if (t != null) {
            t.revokedAt = Instant.now();
        }
        return ResponseEntity.noContent().build();
    }

    static AuthUser user(PracticeAccount a) {
        return new AuthUser().id(a.username).displayName(a.practiceName).roles(List.of("user"));
    }

    static String bearer(String header) {
        return header != null && header.regionMatches(true, 0, "Bearer ", 0, 7) ? header.substring(7).trim() : null;
    }

    private static int recentFails(String ip) {
        Deque<Long> d = FAILS.get(ip);
        if (d == null) {
            return 0;
        }
        long cutoff = System.currentTimeMillis() - WINDOW_MS;
        synchronized (d) {
            while (!d.isEmpty() && d.peekFirst() < cutoff) {
                d.pollFirst();
            }
            return d.size();
        }
    }
}
