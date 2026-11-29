package de.kvb.insthealthcom.web;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ReadListener;
import jakarta.servlet.ServletException;
import jakarta.servlet.ServletInputStream;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletRequestWrapper;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.servlet.HandlerExceptionResolver;
import org.springframework.web.servlet.ModelAndView;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Set;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class HttpSafetyFilter extends OncePerRequestFilter {
    private static final long MAX_BODY = 2L * 1024 * 1024;
    static final String BODY_LIMIT_EXCEEDED = HttpSafetyFilter.class.getName() + ".bodyLimitExceeded";
    private static final Pattern DEMO_ORIGIN = Pattern.compile("https?://(localhost|127\\.0\\.0\\.1|10\\.\\d+\\.\\d+\\.\\d+|192\\.168\\.\\d+\\.\\d+|172\\.(1[6-9]|2\\d|3[01])\\.\\d+\\.\\d+|[a-zA-Z0-9-]+\\.local)(:\\d+)?");
    private final boolean production;
    private final Set<String> allowedOrigins;

    public HttpSafetyFilter(Environment environment, @Value("${CORS_ORIGINS:}") String origins) {
        production = environment.matchesProfiles("prod");
        allowedOrigins = Arrays.stream(origins.split(",")).map(String::strip).filter(s -> !s.isEmpty()).collect(Collectors.toUnmodifiableSet());
    }

    @Override protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        response.setHeader("X-Content-Type-Options", "nosniff");
        response.setHeader("X-Frame-Options", "DENY");
        response.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
        response.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()");
        response.setHeader("Cross-Origin-Opener-Policy", "same-origin");
        String origin = request.getHeader("Origin");
        if (origin != null) {
            boolean allowed = sameOrigin(origin, request) || (production ? allowedOrigins.contains(origin) : DEMO_ORIGIN.matcher(origin).matches());
            if (!allowed) { response.sendError(403); return; }
            response.setHeader("Access-Control-Allow-Origin", origin);
            response.setHeader("Vary", "Origin");
            response.setHeader("Access-Control-Allow-Credentials", "true");
            if ("OPTIONS".equals(request.getMethod()) && request.getHeader("Access-Control-Request-Method") != null) {
                response.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS");
                response.setHeader("Access-Control-Allow-Headers", "Content-Type,Accept,Authorization,X-Practice-Name");
                response.setHeader("Access-Control-Max-Age", "3600");
                response.setStatus(200);
                return;
            }
        }
        if (request.getContentLengthLong() > MAX_BODY) { response.sendError(413); return; }
        try { chain.doFilter(new BoundedRequest(request), response); }
        catch (PayloadTooLarge ex) { if (!response.isCommitted()) response.sendError(413); else throw ex; }
    }

    private static final class PayloadTooLarge extends IOException {}

    private static boolean sameOrigin(String raw, HttpServletRequest request) {
        try {
            var origin = java.net.URI.create(raw);
            int port = origin.getPort() < 0 ? ("https".equalsIgnoreCase(origin.getScheme()) ? 443 : 80) : origin.getPort();
            return origin.getUserInfo() == null && origin.getHost() != null && origin.getRawPath().isEmpty()
                    && origin.getQuery() == null && origin.getFragment() == null
                    && origin.getScheme().equalsIgnoreCase(request.getScheme())
                    && origin.getHost().equalsIgnoreCase(request.getServerName()) && port == request.getServerPort();
        } catch (IllegalArgumentException | NullPointerException ex) { return false; }
    }

    private static final class BoundedRequest extends HttpServletRequestWrapper {
        private ServletInputStream stream;
        BoundedRequest(HttpServletRequest request) { super(request); }
        @Override public ServletInputStream getInputStream() throws IOException {
            if (stream == null) {
                ServletInputStream source = super.getInputStream();
                stream = new ServletInputStream() {
                    long read;
                    @Override public int read() throws IOException {
                        int value = source.read();
                        if (value >= 0 && ++read > MAX_BODY) exceeded();
                        return value;
                    }
                    @Override public int read(byte[] b, int off, int len) throws IOException {
                        int count = source.read(b, off, (int) Math.min(len, MAX_BODY - read + 1));
                        if (count > 0 && (read += count) > MAX_BODY) exceeded();
                        return count;
                    }
                    @Override public boolean isFinished() { return source.isFinished(); }
                    @Override public boolean isReady() { return source.isReady(); }
                    @Override public void setReadListener(ReadListener listener) { source.setReadListener(listener); }
                };
            }
            return stream;
        }
        private void exceeded() throws PayloadTooLarge {
            setAttribute(BODY_LIMIT_EXCEEDED, true);
            throw new PayloadTooLarge();
        }
        @Override public BufferedReader getReader() throws IOException {
            String encoding = getCharacterEncoding();
            return new BufferedReader(new InputStreamReader(getInputStream(), encoding == null ? StandardCharsets.UTF_8 : java.nio.charset.Charset.forName(encoding)));
        }
    }
}

@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
class BodyLimitExceptionResolver implements HandlerExceptionResolver {
    @Override public ModelAndView resolveException(HttpServletRequest request, HttpServletResponse response,
                                                    Object handler, Exception exception) {
        if (!Boolean.TRUE.equals(request.getAttribute(HttpSafetyFilter.BODY_LIMIT_EXCEEDED))) return null;
        response.setStatus(HttpServletResponse.SC_REQUEST_ENTITY_TOO_LARGE);
        return new ModelAndView();
    }
}
