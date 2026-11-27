package de.kvb.insthealthcom;

import jakarta.annotation.Priority;
import jakarta.inject.Inject;
import jakarta.ws.rs.Priorities;
import jakarta.ws.rs.container.ContainerRequestContext;
import jakarta.ws.rs.container.ContainerRequestFilter;
import jakarta.ws.rs.core.Response;
import jakarta.ws.rs.ext.Provider;
import org.eclipse.microprofile.config.inject.ConfigProperty;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;

/**
 * Practice identity (contracts G2/G5): with {@code Authorization: Bearer <token>} the server decides who the practice is
 * and overwrites X-Practice-Name; an unknown, revoked or blocked token is 401. Without a token the old X-Practice-Name
 * header still works unless {@code practice.auth.required=true} (so existing app builds keep working during the switch).
 */
@Provider
@Priority(Priorities.AUTHENTICATION)
public class PracticeAuthFilter implements ContainerRequestFilter {

    /** Request property holding the token's practice name, read by StatusResource. */
    static final String PRACTICE = "cc.practice";

    @ConfigProperty(name = "practice.auth.required", defaultValue = "false")
    boolean required;

    @Inject
    TokenLookup tokens;

    @Override
    public void filter(ContainerRequestContext ctx) {
        String path = "/" + ctx.getUriInfo().getPath().replaceFirst("^/", "");
        boolean practiceCall = path.startsWith("/api/practice/") || ("POST".equals(ctx.getMethod()) && path.equals("/api/status"));
        if (!practiceCall) {
            return;
        }
        String auth = ctx.getHeaderString("Authorization");
        if (auth == null || auth.isBlank()) {
            if (required) {
                ctx.abortWith(Response.status(Response.Status.UNAUTHORIZED).build());
            }
            return;
        }
        String practice = auth.regionMatches(true, 0, "Bearer ", 0, 7) ? tokens.practiceFor(auth.substring(7).trim()) : null;
        if (practice == null) {
            ctx.abortWith(Response.status(Response.Status.UNAUTHORIZED).build());
            return;
        }
        ctx.getHeaders().putSingle("X-Practice-Name", URLEncoder.encode(practice, StandardCharsets.UTF_8).replace("+", "%20"));
        ctx.setProperty(PRACTICE, practice);
    }

}
