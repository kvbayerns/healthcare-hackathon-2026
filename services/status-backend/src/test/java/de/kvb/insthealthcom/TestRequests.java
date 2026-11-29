package de.kvb.insthealthcom;

import io.quarkus.narayana.jta.QuarkusTransaction;
import io.restassured.specification.RequestSpecification;

import static io.restassured.RestAssured.given;

final class TestRequests {
    private TestRequests() {}

    static RequestSpecification staff() {
        return given().auth().preemptive().basic(TestSecurityProfile.USERNAME, TestSecurityProfile.PASSWORD)
                .header("X-Requested-With", "XMLHttpRequest");
    }

    static RequestSpecification practice(String name) {
        String username = "fixture-" + Passwords.sha256(name).substring(0, 20);
        String token = Passwords.token();
        QuarkusTransaction.requiringNew().run(() -> {
            PracticeAccount account = PracticeAccount.byUsername(username);
            if (account == null) {
                account = new PracticeAccount();
                account.username = username;
                account.practiceName = name;
                account.passwordHash = "fixture-only";
                account.persist();
            }
            DeviceToken device = new DeviceToken();
            device.tokenHash = Passwords.sha256(token);
            device.accountId = account.id;
            device.deviceName = "fixture";
            device.persist();
        });
        return given().header("Authorization", "Bearer " + token);
    }
}
