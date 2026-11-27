package de.kvb.insthealthcom;

import de.kvb.insthealthcom.api.AccountsApi;
import de.kvb.insthealthcom.api.model.Account;
import de.kvb.insthealthcom.api.model.BlockRequest;
import de.kvb.insthealthcom.api.model.CreateAccountRequest;
import de.kvb.insthealthcom.api.model.CreatedAccount;
import jakarta.transaction.Transactional;
import jakarta.ws.rs.BadRequestException;
import jakarta.ws.rs.NotFoundException;
import jakarta.ws.rs.core.Response;
import org.eclipse.microprofile.config.inject.ConfigProperty;

import java.time.Instant;
import java.util.List;

/**
 * KVB manages practice logins (contracts/openapi.yaml, tag accounts).
 * shortcut: like all /api/kvb endpoints there is no KVB staff login yet; protect before real use.
 */
public class AccountsResource implements AccountsApi {

    @ConfigProperty(name = "insthealthcom.demo.allow-short-passwords", defaultValue = "false")
    boolean allowShortDemoPasswords;

    @Override
    public Response listAccounts() {
        List<PracticeAccount> all = PracticeAccount.list("order by username");
        return Response.ok(all.stream().map(a -> new Account().username(a.username).practiceName(a.practiceName).blocked(a.blocked)
                .devices((int) DeviceToken.count("accountId = ?1 and revokedAt is null", a.id)).createdAt(a.createdAt)).toList()).build();
    }

    @Override
    @Transactional
    public Response createAccount(CreateAccountRequest req) {
        String username = Input.text(req.getUsername(), "username", 40, true).toLowerCase();
        if (!username.matches("[a-z0-9._-]{3,40}")) {
            throw new BadRequestException("username: 3-40 characters a-z 0-9 . _ -");
        }
        String practice = Input.text(req.getPracticeName(), "practiceName", Input.NAME_MAX, true);
        String password = req.getPassword() == null || req.getPassword().isBlank() ? Passwords.generate() : req.getPassword();
        int minPasswordLength = allowShortDemoPasswords ? 4 : 10;
        if (password.length() < minPasswordLength || password.length() > 200) {
            throw new BadRequestException("password: " + minPasswordLength + "-200 characters");
        }
        PracticeAccount a = PracticeAccount.byUsername(username);
        if (a == null) {
            a = new PracticeAccount();
            a.username = username;
            a.createdAt = Instant.now();
        }
        a.practiceName = practice;
        a.passwordHash = Passwords.hash(password); // re-issuing a password keeps existing devices signed in; block to sign them out
        a.persist();
        return Response.status(Response.Status.CREATED)
                .entity(new CreatedAccount().username(username).practiceName(practice).password(password)).build();
    }

    @Override
    @Transactional
    public Response setAccountBlocked(String username, BlockRequest req) {
        PracticeAccount a = PracticeAccount.byUsername(username == null ? "" : username.toLowerCase());
        if (a == null) {
            throw new NotFoundException();
        }
        a.blocked = Boolean.TRUE.equals(req.getBlocked());
        if (a.blocked) { // A5: every device gets 401 on its next call
            DeviceToken.update("revokedAt = ?1 where accountId = ?2 and revokedAt is null", Instant.now(), a.id);
        }
        return Response.noContent().build();
    }
}
