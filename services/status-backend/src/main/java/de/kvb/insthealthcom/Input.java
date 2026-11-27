package de.kvb.insthealthcom;

import jakarta.ws.rs.BadRequestException;

import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;

/** Shared validation for untrusted request input (the app and dashboard are not authenticated yet). */
final class Input {

    static final int NAME_MAX = 200;

    private Input() {
    }

    /** Trimmed, length-checked text without control characters; null/blank only if optional. */
    static String text(String value, String field, int max, boolean required) {
        String v = value == null ? null : value.strip();
        if (v == null || v.isEmpty()) {
            if (required) {
                throw new BadRequestException(field + " is required");
            }
            return null;
        }
        if (v.length() > max) {
            throw new BadRequestException(field + " must be at most " + max + " characters");
        }
        if (v.chars().anyMatch(c -> Character.isISOControl(c) && c != '\n' && c != '\t')) {
            throw new BadRequestException(field + " contains control characters");
        }
        return v;
    }

    /** The app sends its practice name URL-encoded in X-Practice-Name (contracts/mobile-api.md). */
    static String practiceHeader(String raw) {
        if (raw == null || raw.isBlank()) {
            throw new BadRequestException("X-Practice-Name header is required");
        }
        String decoded;
        try {
            decoded = URLDecoder.decode(raw, StandardCharsets.UTF_8);
        } catch (IllegalArgumentException e) {
            throw new BadRequestException("X-Practice-Name is not valid URL encoding");
        }
        return text(decoded, "X-Practice-Name", NAME_MAX, true);
    }
}
