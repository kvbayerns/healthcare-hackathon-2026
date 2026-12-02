package de.kvb.insthealthcom.repository;

import jakarta.persistence.EntityManager;
import jakarta.persistence.Query;
import org.springframework.stereotype.Repository;

import java.util.List;

/** Typed JPQL queries share the transaction-bound Spring EntityManager. */
@Repository
public class Queries {
    private final EntityManager em;

    public Queries(EntityManager em) { this.em = em; }

    public <T> List<T> select(Class<T> type, String jpql, Object... parameters) {
        var query = em.createQuery(jpql, type);
        bind(query, parameters);
        return query.getResultList();
    }

    public <T> T first(Class<T> type, String jpql, Object... parameters) {
        var query = em.createQuery(jpql, type);
        bind(query, parameters);
        return query.setMaxResults(1).getResultStream().findFirst().orElse(null);
    }

    public long count(String jpql, Object... parameters) {
        var query = em.createQuery(jpql, Long.class);
        bind(query, parameters);
        return query.getSingleResult();
    }

    public int execute(String jpql, Object... parameters) {
        var query = em.createQuery(jpql);
        bind(query, parameters);
        return query.executeUpdate();
    }

    private static void bind(Query query, Object[] parameters) {
        for (int i = 0; i < parameters.length; i++) query.setParameter(i + 1, parameters[i]);
    }
}
