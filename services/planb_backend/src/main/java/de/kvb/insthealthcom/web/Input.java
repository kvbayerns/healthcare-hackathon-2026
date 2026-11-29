package de.kvb.insthealthcom.web;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;

/** Shared validation for request input. */
final class Input {

    static final int NAME_MAX = 200;

    private Input() {
    }

    /** Trimmed, length-checked text without control characters; null/blank only if optional. */
    static String text(String value, String field, int max, boolean required) {
        String v = value == null ? null : value.strip();
        if (v == null || v.isEmpty()) {
            if (required) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, field + " is required");
            }
            return null;
        }
        if (v.length() > max) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, field + " must be at most " + max + " characters");
        }
        if (v.chars().anyMatch(c -> Character.isISOControl(c) && c != '\n' && c != '\t')) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, field + " contains control characters");
        }
        return v;
    }

    /** Decodes the authenticated practice identity supplied by the request filter. */
    static String practiceHeader(String raw) {
        if (raw == null || raw.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "X-Practice-Name header is required");
        }
        String decoded;
        try {
            decoded = URLDecoder.decode(raw, StandardCharsets.UTF_8);
        } catch (IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "X-Practice-Name is not valid URL encoding");
        }
        return text(decoded, "X-Practice-Name", NAME_MAX, true);
    }
}
