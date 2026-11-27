package de.kvb.insthealthcom;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.quarkus.runtime.StartupEvent;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.event.Observes;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import jakarta.transaction.Transactional;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.jboss.logging.Logger;

import java.io.InputStream;

/**
 * Fills the practice and doctor tables once from seed/bavaria-practices.json (exported from the dashboard dataset by
 * scripts/export_practices_seed.mjs). Skipped when the tables already hold data, so a persistent database keeps its rows.
 */
@ApplicationScoped
public class PracticeSeeder {

    private static final Logger LOG = Logger.getLogger(PracticeSeeder.class);

    @Inject
    EntityManager em;

    @Inject
    ObjectMapper json;

    @ConfigProperty(name = "seed.practices.enabled", defaultValue = "true")
    boolean enabled;

    @Transactional
    void onStart(@Observes StartupEvent ev) throws Exception {
        if (!enabled || PracticeEntity.count() > 0) {
            return;
        }
        try (InputStream in = Thread.currentThread().getContextClassLoader().getResourceAsStream("seed/bavaria-practices.json")) {
            if (in == null) {
                LOG.warn("seed/bavaria-practices.json not found: practices table stays empty");
                return;
            }
            JsonNode root = json.readTree(in);
            JsonNode specs = root.get("specialties");
            int n = 0;
            for (JsonNode p : root.get("practices")) {
                PracticeEntity e = new PracticeEntity();
                e.id = p.get("id").asLong();
                e.name = p.get("name").asText();
                e.city = p.get("city").asText();
                e.district = p.get("district").asText();
                e.region = p.get("region").asText();
                e.lat = p.get("lat").asDouble();
                e.lon = p.get("lon").asDouble();
                e.specialty = specs.get(p.get("specialty").asInt()).asText();
                em.persist(e);
                if (++n % 500 == 0) {
                    em.flush();
                    em.clear(); // keep memory flat while inserting ~17k rows
                }
            }
            for (JsonNode d : root.get("doctors")) {
                DoctorEntity e = new DoctorEntity();
                e.id = d.get("id").asLong();
                e.register = d.get("register").asText();
                e.firstName = d.get("firstName").asText();
                e.lastName = d.get("lastName").asText();
                e.specialty = specs.get(d.get("specialty").asInt()).asText();
                e.practiceId = d.get("practiceId").asLong();
                em.persist(e);
                if (++n % 500 == 0) {
                    em.flush();
                    em.clear();
                }
            }
            LOG.infof("Seeded %d practices and %d doctors", root.get("practices").size(), root.get("doctors").size());
        }
    }
}
