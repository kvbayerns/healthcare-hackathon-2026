package de.kvb.insthealthcom;

import jakarta.ws.rs.BadRequestException;
import jakarta.ws.rs.ext.ParamConverter;
import jakarta.ws.rs.ext.ParamConverterProvider;
import jakarta.ws.rs.ext.Provider;

import java.lang.annotation.Annotation;
import java.lang.reflect.Type;
import java.time.Instant;
import java.time.format.DateTimeParseException;

/** Without this a malformed Instant parameter (e.g. {@code since}) yields 404; the contract says 400. */
@Provider
public class InstantParam implements ParamConverterProvider, ParamConverter<Instant> {

    @Override
    @SuppressWarnings("unchecked")
    public <T> ParamConverter<T> getConverter(Class<T> raw, Type generic, Annotation[] annotations) {
        return raw == Instant.class ? (ParamConverter<T>) this : null;
    }

    @Override
    public Instant fromString(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        try {
            return Instant.parse(value);
        } catch (DateTimeParseException e) {
            throw new BadRequestException("must be an ISO 8601 instant, e.g. 2026-11-27T10:15:00Z");
        }
    }

    @Override
    public String toString(Instant value) {
        return value.toString();
    }
}
