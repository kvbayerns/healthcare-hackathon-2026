package de.kvb.insthealthcom;

import jakarta.annotation.Priority;
import jakarta.inject.Inject;
import jakarta.ws.rs.Priorities;
import jakarta.ws.rs.container.ContainerRequestContext;
import jakarta.ws.rs.container.ContainerRequestFilter;
import jakarta.ws.rs.core.Response;
import jakarta.ws.rs.ext.Provider;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.jboss.logging.Logger;

import java.net.URI;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Base64;
import java.util.Optional;

/** Enforces separate practice and staff credentials before invoking an API resource. */
@Provider
@Priority(Priorities.AUTHENTICATION)
public class PracticeAuthFilter implements ContainerRequestFilter {
    private static final Logger LOG = Logger.getLogger(PracticeAuthFilter.class);

    @ConfigProperty(name = "staff.auth.username")
    Optional<String> staffUsername;

    @ConfigProperty(name = "staff.auth.password")
    Optional<String> staffPassword;

    @Inject
    TokenLookup tokens;

    @Override
    public void filter(ContainerRequestContext ctx) {
        String path = "/" + ctx.getUriInfo().getPath().replaceFirst("^/", "");
        boolean practiceCall = path.equals("/api/practice") || path.startsWith("/api/practice/")
                || ("POST".equals(ctx.getMethod()) && path.equals("/api/status"))
                || path.equals("/auth/me") || path.equals("/auth/logout");
        if (practiceCall) {
            String practice = tokens.practiceFor(AuthResource.bearer(ctx.getHeaderString("Authorization")));
            if (practice == null) {
                LOG.warn("Practice authentication rejected");
                ctx.abortWith(Response.status(Response.Status.UNAUTHORIZED).build());
                return;
            }
            // Generated API interfaces consume this header; discard the client-supplied value first.
            ctx.getHeaders().putSingle("X-Practice-Name", URLEncoder.encode(practice, StandardCharsets.UTF_8).replace("+", "%20"));
            return;
        }
        if (!path.equals("/api") && !path.startsWith("/api/") && !path.equals("/auth/staff")) {
            return;
        }
        if (!staffAuthorized(ctx.getHeaderString("Authorization"))) {
            LOG.warn("Staff authentication rejected");
            ctx.abortWith(Response.status(Response.Status.UNAUTHORIZED)
                    .header("WWW-Authenticate", "Basic realm=\"Plan B staff\", charset=\"UTF-8\"").build());
            return;
        }
        if (!"GET".equals(ctx.getMethod()) && !"HEAD".equals(ctx.getMethod()) && !"OPTIONS".equals(ctx.getMethod())) {
            String origin = ctx.getHeaderString("Origin");
            String fetchSite = ctx.getHeaderString("Sec-Fetch-Site");
            if (!"XMLHttpRequest".equals(ctx.getHeaderString("X-Requested-With"))
                    || (origin != null && !sameOrigin(origin, ctx.getUriInfo().getBaseUri()))
                    || (fetchSite != null && !fetchSite.equals("same-origin") && !fetchSite.equals("none"))) {
                ctx.abortWith(Response.status(Response.Status.FORBIDDEN).build());
            }
        }
    }

    private boolean staffAuthorized(String header) {
        if (staffUsername.isEmpty() || staffPassword.isEmpty() || staffUsername.get().isBlank()
                || staffPassword.get().isBlank() || staffUsername.get().contains(":")) {
            return false;
        }
        if (header == null || !header.regionMatches(true, 0, "Basic ", 0, 6)) {
            return false;
        }
        try {
            byte[] supplied = Base64.getDecoder().decode(header.substring(6).trim());
            byte[] expected = (staffUsername.get() + ":" + staffPassword.get()).getBytes(StandardCharsets.UTF_8);
            return MessageDigest.isEqual(expected, supplied);
        } catch (IllegalArgumentException ex) {
            return false;
        }
    }

    private static boolean sameOrigin(String rawOrigin, URI base) {
        try {
            URI origin = URI.create(rawOrigin);
            return origin.getUserInfo() == null && origin.getHost() != null && origin.getRawPath().isEmpty()
                    && origin.getQuery() == null && origin.getFragment() == null
                    && origin.getScheme().equalsIgnoreCase(base.getScheme())
                    && origin.getHost().equalsIgnoreCase(base.getHost()) && port(origin) == port(base);
        } catch (IllegalArgumentException | NullPointerException ex) {
            return false;
        }
    }

    private static int port(URI uri) {
        return uri.getPort() != -1 ? uri.getPort() : "https".equalsIgnoreCase(uri.getScheme()) ? 443 : 80;
    }
}
