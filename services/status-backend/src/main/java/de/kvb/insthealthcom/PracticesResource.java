package de.kvb.insthealthcom;

import de.kvb.insthealthcom.api.PracticesApi;
import de.kvb.insthealthcom.api.model.Doctor;
import de.kvb.insthealthcom.api.model.DoctorPage;
import de.kvb.insthealthcom.api.model.Practice;
import de.kvb.insthealthcom.api.model.PracticeDetail;
import de.kvb.insthealthcom.api.model.PracticePage;
import io.quarkus.hibernate.orm.panache.PanacheQuery;
import io.quarkus.panache.common.Page;
import io.quarkus.panache.common.Parameters;
import jakarta.ws.rs.NotFoundException;
import jakarta.ws.rs.core.Response;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * Practices and doctors for the KVB (contracts/openapi.yaml, tag practices).
 * shortcut: like all /api/kvb endpoints there is no KVB staff login yet.
 */
public class PracticesResource implements PracticesApi {

    @Override
    public Response listPractices(String q, String region, String specialty, Integer page, Integer size) {
        StringBuilder where = new StringBuilder("1 = 1");
        Map<String, Object> params = new HashMap<>();
        String text = Input.text(q, "q", 100, false);
        if (text != null) {
            where.append(" and (lower(name) like :q or lower(city) like :q or lower(district) like :q)");
            params.put("q", "%" + text.toLowerCase() + "%");
        }
        if (region != null && !region.isBlank()) {
            where.append(" and region = :region");
            params.put("region", region.strip());
        }
        if (specialty != null && !specialty.isBlank()) {
            where.append(" and specialty = :specialty");
            params.put("specialty", specialty.strip());
        }
        PanacheQuery<PracticeEntity> query = PracticeEntity.find(where + " order by id", params);
        List<PracticeEntity> rows = query.page(Page.of(page, size)).list();
        Map<Long, Long> counts = doctorCounts(rows.stream().map(r -> r.id).toList());
        return Response.ok(new PracticePage().total(query.count()).page(page).size(size)
                .items(rows.stream().map(r -> practice(r).doctorCount(counts.getOrDefault(r.id, 0L).intValue())).toList())).build();
    }

    @Override
    public Response getPractice(String rawId) {
        Long id = PracticeMessageResource.parseId(rawId);
        PracticeEntity p = id == null ? null : PracticeEntity.findById(id);
        if (p == null) {
            throw new NotFoundException();
        }
        List<DoctorEntity> docs = DoctorEntity.list("practiceId = ?1 order by id", p.id);
        return Response.ok(new PracticeDetail().id(p.id).name(p.name).city(p.city).district(p.district).region(p.region)
                .lat(p.lat).lon(p.lon).specialty(p.specialty).doctorCount(docs.size())
                .doctors(docs.stream().map(d -> doctor(d, p.name)).toList())).build();
    }

    @Override
    public Response listDoctors(String q, String specialty, Integer page, Integer size) {
        StringBuilder where = new StringBuilder("1 = 1");
        Map<String, Object> params = new HashMap<>();
        String text = Input.text(q, "q", 100, false);
        if (text != null) {
            where.append(" and (lower(firstName) like :q or lower(lastName) like :q or lower(register) like :q)");
            params.put("q", "%" + text.toLowerCase() + "%");
        }
        if (specialty != null && !specialty.isBlank()) {
            where.append(" and specialty = :specialty");
            params.put("specialty", specialty.strip());
        }
        PanacheQuery<DoctorEntity> query = DoctorEntity.find(where + " order by id", params);
        List<DoctorEntity> rows = query.page(Page.of(page, size)).list();
        List<Long> ids = rows.stream().map(d -> d.practiceId).distinct().toList();
        Map<Long, String> names = ids.isEmpty() ? Map.of() // "in ()" is invalid SQL
                : PracticeEntity.<PracticeEntity>list("id in :ids", Parameters.with("ids", ids)).stream().collect(Collectors.toMap(p -> p.id, p -> p.name));
        return Response.ok(new DoctorPage().total(query.count()).page(page).size(size)
                .items(rows.stream().map(d -> doctor(d, names.get(d.practiceId))).toList())).build();
    }

    private static Map<Long, Long> doctorCounts(List<Long> practiceIds) {
        if (practiceIds.isEmpty()) {
            return Map.of();
        }
        List<Object[]> rows = DoctorEntity.getEntityManager()
                .createQuery("select d.practiceId, count(d) from DoctorEntity d where d.practiceId in :ids group by d.practiceId", Object[].class)
                .setParameter("ids", practiceIds).getResultList();
        return rows.stream().collect(Collectors.toMap(r -> (Long) r[0], r -> (Long) r[1]));
    }

    private static Practice practice(PracticeEntity p) {
        return new Practice().id(p.id).name(p.name).city(p.city).district(p.district).region(p.region).lat(p.lat).lon(p.lon).specialty(p.specialty);
    }

    private static Doctor doctor(DoctorEntity d, String practiceName) {
        return new Doctor().id(d.id).register(d.register).firstName(d.firstName).lastName(d.lastName).specialty(d.specialty)
                .practiceId(d.practiceId).practiceName(practiceName);
    }
}
