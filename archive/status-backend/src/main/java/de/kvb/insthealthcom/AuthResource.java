package de.kvb.insthealthcom;

import de.kvb.insthealthcom.api.AuthApi;
import de.kvb.insthealthcom.api.model.AuthUser;
import de.kvb.insthealthcom.api.model.LoginRequest;
import de.kvb.insthealthcom.api.model.LoginResponse;
import io.vertx.core.http.HttpServerRequest;
import jakarta.inject.Inject;
import jakarta.persistence.LockModeType;
import jakarta.transaction.Transactional;
import jakarta.ws.rs.core.Context;
import jakarta.ws.rs.core.Response;
import org.jboss.logging.Logger;

import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/** Practice login in the format of the Flutter app's HttpAuthService (practice OpenAPI contract, tag auth). */
public class AuthResource implements AuthApi {

    private static final Logger LOG = Logger.getLogger(AuthResource.class);
    private static final int MAX_FAILS = 5;
    private static final long WINDOW_MS = 5 * 60_000;
    /** Brute-force brake per client address (in memory, resets on restart). */
    static final Map<String, Deque<Long>> FAILS = new ConcurrentHashMap<>();

    @Context
    HttpServerRequest http;

    @Inject
    TokenLookup tokens;

    @Override
    @Transactional
    public Response login(LoginRequest req) {
        String ip = http.remoteAddress() == null ? "?" : http.remoteAddress().hostAddress();
        if (recentFails(ip) >= MAX_FAILS) {
            LOG.warn("Practice login throttled");
            return Response.status(429).build();
        }
        String username = req.getUsername() == null ? "" : req.getUsername().strip().toLowerCase();
        PracticeAccount account = username.isEmpty() ? null : PracticeAccount.byUsername(username);
        boolean ok = account != null && req.getPassword() != null && Passwords.matches(req.getPassword(), account.passwordHash);
        if (!ok || account.blocked) {
            FAILS.computeIfAbsent(ip, k -> new ArrayDeque<>()).add(System.currentTimeMillis());
            LOG.warn("Practice login rejected");
            return Response.status(Response.Status.UNAUTHORIZED).build();
        }
        if (Passwords.needsRehash(account.passwordHash)) {
            String verifiedHash = account.passwordHash;
            // Re-read under a write lock so migration does not overwrite a concurrent password reset or upgrade.
            PracticeAccount.getEntityManager().refresh(account, LockModeType.PESSIMISTIC_WRITE);
            if (!account.blocked && verifiedHash.equals(account.passwordHash)) {
                account.passwordHash = Passwords.hash(req.getPassword());
            }
        }
        FAILS.remove(ip);
        Presence.seen(account);
        String token = Passwords.token();
        DeviceToken t = new DeviceToken();
        t.tokenHash = Passwords.sha256(token);
        t.accountId = account.id;
        t.deviceName = Input.text(req.getDeviceName(), "deviceName", 80, false);
        t.createdAt = Instant.now();
        t.lastSeenAt = t.createdAt;
        t.persist();
        // No expiresIn: a token stays valid until logout or a KVB block (requirement G4).
        return Response.ok(new LoginResponse().accessToken(token).user(user(account))).build();
    }

    @Override
    public Response me() {
        PracticeAccount account = tokens.accountFor(bearer(http.getHeader("Authorization")));
        return account == null ? Response.status(Response.Status.UNAUTHORIZED).build() : Response.ok(user(account)).build();
    }

    @Override
    @Transactional
    public Response logout() {
        String token = bearer(http.getHeader("Authorization"));
        DeviceToken t = token == null ? null : DeviceToken.active(Passwords.sha256(token));
        if (t != null) {
            t.revokedAt = Instant.now();
        }
        return Response.noContent().build();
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
