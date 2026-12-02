package de.kvb.insthealthcom.web;

import de.kvb.insthealthcom.model.DashboardDoctor;
import de.kvb.insthealthcom.model.DashboardMetadata;
import de.kvb.insthealthcom.model.DashboardOffice;
import de.kvb.insthealthcom.model.DashboardState;

import org.springframework.web.bind.annotation.RestController;
import org.springframework.beans.factory.annotation.Autowired;
import jakarta.persistence.EntityManager;

import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import de.kvb.insthealthcom.api.DashboardApi;
import tools.jackson.databind.node.ObjectNode;
import jakarta.transaction.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;

@RestController
@Transactional
public class DashboardResource implements DashboardApi {
    @Autowired EntityManager em;
    @Autowired ObjectMapper mapper;
    @Autowired Environment environment;
    @Value("${dashboard.other-mode-url:}") String otherModeUrl;

    @Override
    public ResponseEntity<ObjectNode> getDashboardData() {
        ObjectNode result = (ObjectNode) readJson(em.find(DashboardMetadata.class, 1L).data);
        var offices = em.createQuery("from DashboardOffice order by id", DashboardOffice.class).getResultList();
        var coordinates = result.putArray("offices");
        for (var office : offices) {
            coordinates.addArray().add(office.longitude).add(office.latitude).add(office.specialty).add(office.cityIndex);
        }
        var records = mapper.valueToTree(offices);
        var state = readJson(em.find(DashboardState.class, 1L).data);
        var overrides = state.path("overrides");
        int hours = state.path("hours").asInt();
        for (int i = 0; i < offices.size(); i++) {
            var override = overrides.path(offices.get(i).id.toString());
            if (override.isObject()) {
                ObjectNode record = (ObjectNode) records.get(i);
                record.set("last", override.path("last"));
                record.put("age", Math.max(0, hours - override.path("at").asInt()));
            }
        }
        result.set("practiceRecords", records);
        result.set("doctors", mapper.valueToTree(em.createQuery("from DashboardDoctor order by id", DashboardDoctor.class).getResultList()));
        var mode = result.putObject("mode");
        mode.put("demo", !environment.matchesProfiles("prod"));
        if (!otherModeUrl.isBlank()) mode.put("switchUrl", otherModeUrl);
        else mode.putNull("switchUrl");
        return ResponseEntity.ok(result);
    }

    public record StatusUpdate(String last, Integer age) {}

    @Override
    @Transactional
    public ResponseEntity<DashboardOffice> updateDashboardOfficeStatus(Long id, String xRequestedWith, StatusUpdate update) {
        if (update == null || update.age() == null || update.age() < 0 ||
                (update.last() != null && !update.last().equals("available") && !update.last().equals("unavailable"))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        DashboardOffice office = em.find(DashboardOffice.class, id);
        if (office == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        office.last = update.last();
        office.age = update.age();
        DashboardState saved = em.find(DashboardState.class, 1L);
        ObjectNode state = (ObjectNode) readJson(saved.data);
        if (state.path("overrides") instanceof ObjectNode overrides) {
            overrides.remove(Long.toString(id));
            saved.data = writeJson(state);
        }
        return ResponseEntity.ok(office);
    }

    @Override
    public ResponseEntity<ObjectNode> getDashboardState() {
        return ResponseEntity.ok((ObjectNode) readJson(em.find(DashboardState.class, 1L).data));
    }

    @Override
    @Transactional
    public ResponseEntity<Void> saveDashboardState(String xRequestedWith, ObjectNode state) {
        if (state == null || !state.path("requests").isArray() ||
                !state.path("surveys").isArray() || !state.path("reports").isArray() ||
                !state.path("messages").isArray() || !state.path("history").isArray() ||
                !state.path("addedOffices").isArray() || !state.path("addedDoctors").isArray() ||
                !state.path("linkedDoctors").isArray() || !state.path("overrides").isObject() ||
                !state.path("hours").isNumber() || !state.path("threshold").isNumber() ||
                !state.path("lang").isTextual()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Incomplete dashboard state");
        }
        em.find(DashboardState.class, 1L).data = writeJson(state);
        return ResponseEntity.noContent().build();
    }

    @Override
    @Transactional
    public ResponseEntity<ObjectNode> resetDashboard(String xRequestedWith) {
        DashboardState state = em.find(DashboardState.class, 1L);
        state.data = state.initialData;
        em.createQuery("update DashboardOffice set last = initialLast, age = initialAge").executeUpdate();
        return ResponseEntity.ok((ObjectNode) readJson(state.data));
    }

    private JsonNode readJson(String value) {
        try {
            return mapper.readTree(value);
        } catch (JacksonException e) {
            throw new IllegalStateException("Invalid stored dashboard JSON", e);
        }
    }

    private String writeJson(JsonNode value) {
        try {
            return mapper.writeValueAsString(value);
        } catch (JacksonException e) {
            throw new IllegalStateException("Could not serialize dashboard JSON", e);
        }
    }
}
