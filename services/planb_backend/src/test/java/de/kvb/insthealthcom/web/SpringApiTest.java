package de.kvb.insthealthcom.web;

import de.kvb.insthealthcom.model.PracticeAccount;

import io.restassured.RestAssured;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.parallel.ResourceLock;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/** A real HTTP server with committed fixtures visible to request threads. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("demo")
@TestPropertySource(properties = {
        "staff.auth.username=test-staff", "staff.auth.password=test-staff-password",
        "spring.datasource.url=jdbc:h2:mem:planb-test-${random.uuid};DB_CLOSE_DELAY=-1"
})
@ResourceLock("spring-api-test-database-and-rest-assured")
abstract class SpringApiTest {
    static EntityManager em;
    static TransactionTemplate transaction;

    @LocalServerPort
    int port;

    @Autowired
    EntityManager entityManager;

    @Autowired
    PlatformTransactionManager transactionManager;

    @BeforeEach
    void prepareApiTest() {
        RestAssured.port = port;
        em = entityManager;
        transaction = new TransactionTemplate(transactionManager);
        AuthResource.FAILS.clear();
        inTransaction(() -> {
            for (String table : new String[] {"message_answer", "kvb_message_option", "kvb_message_recipient",
                    "kvb_message", "kvb_note", "disruption", "offline_period", "device_token", "practice_account"}) {
                em.createNativeQuery("DELETE FROM " + table).executeUpdate();
            }
            em.createQuery("delete from PracticeStatus s where s.practiceName not in :seeds")
                    .setParameter("seeds", java.util.List.of("Praxis Musterstadt Nord (synthetic)",
                            "Gemeinschaftspraxis Isartal (synthetic)"))
                    .executeUpdate();
            em.createQuery("update DashboardState s set s.data = s.initialData").executeUpdate();
            em.createQuery("update DashboardOffice o set o.last = o.initialLast, o.age = o.initialAge").executeUpdate();
        });
    }

    static void inTransaction(Runnable work) {
        transaction.executeWithoutResult(status -> work.run());
    }

    static PracticeAccount account(String username) {
        return em.createQuery("select a from PracticeAccount a where a.username = :username", PracticeAccount.class)
                .setParameter("username", username).getResultStream().findFirst().orElse(null);
    }
}
