package de.kvb.insthealthcom.web;

import de.kvb.insthealthcom.model.PracticeAccount;
import de.kvb.insthealthcom.repository.Queries;

import org.springframework.web.bind.annotation.RestController;
import org.springframework.beans.factory.annotation.Autowired;
import jakarta.persistence.EntityManager;

import de.kvb.insthealthcom.api.AccountsApi;
import de.kvb.insthealthcom.api.model.Account;
import de.kvb.insthealthcom.api.model.BlockRequest;
import de.kvb.insthealthcom.api.model.CreateAccountRequest;
import de.kvb.insthealthcom.api.model.CreatedAccount;
import jakarta.transaction.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.beans.factory.annotation.Value;

import java.time.Instant;
import java.util.List;

/** KVB manages practice logins (operator OpenAPI contract, tag accounts). */
@RestController
@Transactional
public class AccountsResource implements AccountsApi {
    @Autowired EntityManager entityManager;
    @Autowired Queries queries;


    @Value("${insthealthcom.demo.allow-short-passwords:false}")
    boolean allowShortDemoPasswords;

    @Override
    public ResponseEntity<List<Account>> listAccounts() {
        List<PracticeAccount> all = queries.select(PracticeAccount.class, "from PracticeAccount order by username");
        return ResponseEntity.ok(all.stream().map(a -> new Account().username(a.username).practiceName(a.practiceName).blocked(a.blocked)
                .devices((int) queries.count("select count(e) from DeviceToken e where accountId = ?1 and revokedAt is null", a.id)).createdAt(a.createdAt)).toList());
    }

    @Override
    @Transactional
    public ResponseEntity<CreatedAccount> createAccount(String xRequestedWith, CreateAccountRequest req) {
        String username = Input.text(req.getUsername(), "username", 40, true).toLowerCase();
        if (!username.matches("[a-z0-9._-]{3,40}")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "username: 3-40 characters a-z 0-9 . _ -");
        }
        String practice = Input.text(req.getPracticeName(), "practiceName", Input.NAME_MAX, true);
        String password = req.getPassword() == null || req.getPassword().isBlank() ? Passwords.generate() : req.getPassword();
        int minPasswordLength = allowShortDemoPasswords ? 4 : 10;
        if (password.length() < minPasswordLength || password.length() > 200) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "password: " + minPasswordLength + "-200 characters");
        }
        PracticeAccount a = queries.first(PracticeAccount.class, "from PracticeAccount where username = ?1", username);
        if (a == null) {
            a = new PracticeAccount();
            a.username = username;
            a.createdAt = Instant.now();
        }
        a.practiceName = practice;
        a.passwordHash = Passwords.hash(password); // re-issuing a password keeps existing devices signed in; block to sign them out
        entityManager.persist(a);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(new CreatedAccount().username(username).practiceName(practice).password(password));
    }

    @Override
    @Transactional
    public ResponseEntity<Void> setAccountBlocked(String username, String xRequestedWith, BlockRequest req) {
        PracticeAccount a = queries.first(PracticeAccount.class, "from PracticeAccount where username = ?1", username == null ? "" : username.toLowerCase());
        if (a == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
        a.blocked = Boolean.TRUE.equals(req.getBlocked());
        if (a.blocked) { // A5: every device gets 401 on its next call
            queries.execute("update DeviceToken set revokedAt = ?1 where accountId = ?2 and revokedAt is null", Instant.now(), a.id);
        }
        return ResponseEntity.noContent().build();
    }
}
