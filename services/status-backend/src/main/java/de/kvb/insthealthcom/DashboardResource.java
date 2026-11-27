package de.kvb.insthealthcom;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import jakarta.transaction.Transactional;
import jakarta.ws.rs.BadRequestException;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.NotFoundException;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.PUT;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;

@Path("/api/dashboard")
@Produces(MediaType.APPLICATION_JSON)
public class DashboardResource {
    @Inject EntityManager em;
    @Inject ObjectMapper mapper;

    @GET
    @Path("/data")
    public ObjectNode data() throws Exception {
        ObjectNode result = (ObjectNode) mapper.readTree(em.find(DashboardMetadata.class, 1L).data);
        var offices = em.createQuery("from DashboardOffice order by id", DashboardOffice.class).getResultList();
        var coordinates = result.putArray("offices");
        for (var office : offices) {
            coordinates.addArray().add(office.longitude).add(office.latitude).add(office.specialty).add(office.cityIndex);
        }
        var records = mapper.valueToTree(offices);
        var state = mapper.readTree(em.find(DashboardState.class, 1L).data);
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
        return result;
    }

    public record StatusUpdate(String last, Integer age) {}

    @PUT
    @Path("/offices/{id}/status")
    @Consumes(MediaType.APPLICATION_JSON)
    @Transactional
    public DashboardOffice updateStatus(@PathParam("id") long id, StatusUpdate update) throws Exception {
        if (update == null || update.age() == null || update.age() < 0 ||
                (update.last() != null && !update.last().equals("available") && !update.last().equals("unavailable"))) {
            throw new BadRequestException();
        }
        DashboardOffice office = em.find(DashboardOffice.class, id);
        if (office == null) throw new NotFoundException();
        office.last = update.last();
        office.age = update.age();
        DashboardState saved = em.find(DashboardState.class, 1L);
        ObjectNode state = (ObjectNode) mapper.readTree(saved.data);
        if (state.path("overrides") instanceof ObjectNode overrides) {
            overrides.remove(Long.toString(id));
            saved.data = mapper.writeValueAsString(state);
        }
        return office;
    }

    @GET
    @Path("/state")
    public ObjectNode state() throws Exception {
        return (ObjectNode) mapper.readTree(em.find(DashboardState.class, 1L).data);
    }

    @PUT
    @Path("/state")
    @Consumes(MediaType.APPLICATION_JSON)
    @Transactional
    public Response saveState(ObjectNode state) throws Exception {
        if (state == null || !state.path("requests").isArray() || state.path("requests").isEmpty() ||
                !state.path("surveys").isArray() || !state.path("reports").isArray() ||
                !state.path("messages").isArray() || !state.path("history").isArray() ||
                !state.path("addedOffices").isArray() || !state.path("addedDoctors").isArray() ||
                !state.path("linkedDoctors").isArray() || !state.path("overrides").isObject() ||
                !state.path("hours").isNumber() || !state.path("threshold").isNumber() ||
                !state.path("lang").isTextual()) {
            throw new BadRequestException("Incomplete dashboard state");
        }
        em.find(DashboardState.class, 1L).data = mapper.writeValueAsString(state);
        return Response.noContent().build();
    }

    @POST
    @Path("/reset")
    @Transactional
    public ObjectNode reset() throws Exception {
        DashboardState state = em.find(DashboardState.class, 1L);
        state.data = state.initialData;
        em.createQuery("update DashboardOffice set last = initialLast, age = initialAge").executeUpdate();
        return (ObjectNode) mapper.readTree(state.data);
    }
}
