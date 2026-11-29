package de.kvb.insthealthcom;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import de.kvb.insthealthcom.api.DashboardApi;
import io.quarkus.runtime.configuration.ConfigUtils;
import com.fasterxml.jackson.databind.node.ObjectNode;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import jakarta.transaction.Transactional;
import jakarta.ws.rs.BadRequestException;
import jakarta.ws.rs.NotFoundException;
import jakarta.ws.rs.core.Response;
import org.eclipse.microprofile.config.inject.ConfigProperty;

import java.util.Optional;

public class DashboardResource implements DashboardApi {
    @Inject EntityManager em;
    @Inject ObjectMapper mapper;
    @ConfigProperty(name = "dashboard.other-mode-url") Optional<String> otherModeUrl;

    @Override
    public Response getDashboardData() {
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
        var profiles = ConfigUtils.getProfiles();
        var mode = result.putObject("mode");
        mode.put("demo", !profiles.contains("prod") &&
                (profiles.contains("demo") || profiles.contains("dev") || profiles.contains("test")));
        if (otherModeUrl.isPresent()) mode.put("switchUrl", otherModeUrl.get());
        else mode.putNull("switchUrl");
        return Response.ok(result).build();
    }

    public record StatusUpdate(String last, Integer age) {}

    @Override
    @Transactional
    public Response updateDashboardOfficeStatus(Long id, StatusUpdate update) {
        if (update == null || update.age() == null || update.age() < 0 ||
                (update.last() != null && !update.last().equals("available") && !update.last().equals("unavailable"))) {
            throw new BadRequestException();
        }
        DashboardOffice office = em.find(DashboardOffice.class, id);
        if (office == null) throw new NotFoundException();
        office.last = update.last();
        office.age = update.age();
        DashboardState saved = em.find(DashboardState.class, 1L);
        ObjectNode state = (ObjectNode) readJson(saved.data);
        if (state.path("overrides") instanceof ObjectNode overrides) {
            overrides.remove(Long.toString(id));
            saved.data = writeJson(state);
        }
        return Response.ok(office).build();
    }

    @Override
    public Response getDashboardState() {
        return Response.ok(readJson(em.find(DashboardState.class, 1L).data)).build();
    }

    @Override
    @Transactional
    public Response saveDashboardState(ObjectNode state) {
        if (state == null || !state.path("requests").isArray() ||
                !state.path("surveys").isArray() || !state.path("reports").isArray() ||
                !state.path("messages").isArray() || !state.path("history").isArray() ||
                !state.path("addedOffices").isArray() || !state.path("addedDoctors").isArray() ||
                !state.path("linkedDoctors").isArray() || !state.path("overrides").isObject() ||
                !state.path("hours").isNumber() || !state.path("threshold").isNumber() ||
                !state.path("lang").isTextual()) {
            throw new BadRequestException("Incomplete dashboard state");
        }
        em.find(DashboardState.class, 1L).data = writeJson(state);
        return Response.noContent().build();
    }

    @Override
    @Transactional
    public Response resetDashboard() {
        DashboardState state = em.find(DashboardState.class, 1L);
        state.data = state.initialData;
        em.createQuery("update DashboardOffice set last = initialLast, age = initialAge").executeUpdate();
        return Response.ok(readJson(state.data)).build();
    }

    private JsonNode readJson(String value) {
        try {
            return mapper.readTree(value);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Invalid stored dashboard JSON", e);
        }
    }

    private String writeJson(JsonNode value) {
        try {
            return mapper.writeValueAsString(value);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Could not serialize dashboard JSON", e);
        }
    }
}
