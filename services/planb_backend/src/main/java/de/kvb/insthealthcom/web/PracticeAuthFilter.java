package de.kvb.insthealthcom.web;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletRequestWrapper;
import jakarta.servlet.http.HttpServletResponse;
import org.jboss.logging.Logger;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.net.URI;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.Base64;
import java.util.Collections;
import java.util.Enumeration;

/** Enforces separate practice and staff credentials before invoking an API resource. */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 1)
public class PracticeAuthFilter extends OncePerRequestFilter {
    private static final Logger LOG = Logger.getLogger(PracticeAuthFilter.class);
    private static final String PRACTICE_HEADER = "X-Practice-Name";
    private final String staffUsername;
    private final String staffPassword;
    private final TokenLookup tokens;

    public PracticeAuthFilter(@Value("${staff.auth.username:}") String staffUsername,
                              @Value("${staff.auth.password:}") String staffPassword, TokenLookup tokens) {
        this.staffUsername = staffUsername;
        this.staffPassword = staffPassword;
        this.tokens = tokens;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String path = request.getServletPath();
        if (request.getPathInfo() != null) path += request.getPathInfo();
        boolean practiceCall = path.equals("/api/practice") || path.startsWith("/api/practice/")
                || ("POST".equals(request.getMethod()) && path.equals("/api/status"))
                || path.equals("/auth/me") || path.equals("/auth/logout");
        if (practiceCall) {
            String practice = tokens.practiceFor(AuthResource.bearer(request.getHeader("Authorization")));
            if (practice == null) {
                LOG.warn("Practice authentication rejected");
                response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
                return;
            }
            request.setAttribute("authenticatedPractice", practice);
            String encoded = URLEncoder.encode(practice, StandardCharsets.UTF_8).replace("+", "%20");
            chain.doFilter(new PracticeRequest(request, encoded), response);
            return;
        }
        if (!path.equals("/api") && !path.startsWith("/api/") && !path.equals("/auth/staff")) {
            chain.doFilter(request, response);
            return;
        }
        if (!staffAuthorized(request.getHeader("Authorization"))) {
            LOG.warn("Staff authentication rejected");
            response.setHeader("WWW-Authenticate", "Basic realm=\"Plan B staff\", charset=\"UTF-8\"");
            response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
            return;
        }
        String method = request.getMethod();
        if (!"GET".equals(method) && !"HEAD".equals(method) && !"OPTIONS".equals(method)) {
            String origin = request.getHeader("Origin");
            String fetchSite = request.getHeader("Sec-Fetch-Site");
            if (!"XMLHttpRequest".equals(request.getHeader("X-Requested-With"))
                    || (origin != null && !sameOrigin(origin, request))
                    || (fetchSite != null && !fetchSite.equals("same-origin") && !fetchSite.equals("none"))) {
                response.setStatus(HttpServletResponse.SC_FORBIDDEN);
                return;
            }
        }
        chain.doFilter(request, response);
    }

    private boolean staffAuthorized(String header) {
        if (staffUsername.isBlank() || staffPassword.isBlank() || staffUsername.contains(":")) {
            return false;
        }
        if (header == null || !header.regionMatches(true, 0, "Basic ", 0, 6)) {
            return false;
        }
        try {
            byte[] supplied = Base64.getDecoder().decode(header.substring(6).trim());
            byte[] expected = (staffUsername + ":" + staffPassword).getBytes(StandardCharsets.UTF_8);
            return MessageDigest.isEqual(expected, supplied);
        } catch (IllegalArgumentException ex) {
            return false;
        }
    }

    private static boolean sameOrigin(String rawOrigin, HttpServletRequest request) {
        try {
            URI origin = URI.create(rawOrigin);
            int port = origin.getPort() != -1 ? origin.getPort() : "https".equalsIgnoreCase(origin.getScheme()) ? 443 : 80;
            return origin.getUserInfo() == null && origin.getHost() != null && origin.getRawPath().isEmpty()
                    && origin.getQuery() == null && origin.getFragment() == null
                    && origin.getScheme().equalsIgnoreCase(request.getScheme())
                    && origin.getHost().equalsIgnoreCase(request.getServerName()) && port == request.getServerPort();
        } catch (IllegalArgumentException | NullPointerException ex) {
            return false;
        }
    }

    private static final class PracticeRequest extends HttpServletRequestWrapper {
        private final String practice;

        private PracticeRequest(HttpServletRequest request, String practice) {
            super(request);
            this.practice = practice;
        }

        @Override
        public String getHeader(String name) {
            return PRACTICE_HEADER.equalsIgnoreCase(name) ? practice : super.getHeader(name);
        }

        @Override
        public int getIntHeader(String name) {
            return PRACTICE_HEADER.equalsIgnoreCase(name) ? Integer.parseInt(practice) : super.getIntHeader(name);
        }

        @Override
        public long getDateHeader(String name) {
            if (PRACTICE_HEADER.equalsIgnoreCase(name)) {
                throw new IllegalArgumentException("X-Practice-Name is not a date header");
            }
            return super.getDateHeader(name);
        }

        @Override
        public Enumeration<String> getHeaders(String name) {
            return PRACTICE_HEADER.equalsIgnoreCase(name)
                    ? Collections.enumeration(Collections.singletonList(practice)) : super.getHeaders(name);
        }

        @Override
        public Enumeration<String> getHeaderNames() {
            Enumeration<String> original = super.getHeaderNames();
            ArrayList<String> names = new ArrayList<>();
            if (original != null) {
                while (original.hasMoreElements()) {
                    String name = original.nextElement();
                    if (!PRACTICE_HEADER.equalsIgnoreCase(name)) names.add(name);
                }
            }
            names.add(PRACTICE_HEADER);
            return Collections.enumeration(names);
        }
    }
}
