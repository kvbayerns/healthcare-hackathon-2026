package de.kvb.insthealthcom.web;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletRequestWrapper;
import jakarta.servlet.http.HttpServletResponse;
import org.jboss.logging.Logger;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Enumeration;

/** Authenticates practice-token requests before staff security chains. */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 1)
public class PracticeAuthFilter extends OncePerRequestFilter {
    private static final Logger LOG = Logger.getLogger(PracticeAuthFilter.class);
    private static final String PRACTICE_HEADER = "X-Practice-Name";
    private final TokenLookup tokens;

    public PracticeAuthFilter(TokenLookup tokens) {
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
        chain.doFilter(request, response);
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
