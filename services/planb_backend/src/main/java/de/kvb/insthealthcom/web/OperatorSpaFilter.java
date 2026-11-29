package de.kvb.insthealthcom.web;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Locale;

/** Serves Angular navigation without intercepting API routes or missing static assets. */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 2)
public class OperatorSpaFilter extends OncePerRequestFilter {
    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String path = request.getServletPath();
        if (request.getPathInfo() != null) path += request.getPathInfo();
        boolean navigationMethod = "GET".equals(request.getMethod()) || "HEAD".equals(request.getMethod());
        if (navigationMethod && (path.equals("/operator") || path.equals("/") || path.equals("/v2") || path.equals("/v2/"))) {
            String query = request.getQueryString();
            response.sendRedirect(request.getContextPath() + "/operator/" + (query == null ? "" : "?" + query));
            return;
        }
        String accept = request.getHeader("Accept");
        boolean htmlNavigation = accept != null && accept.toLowerCase(Locale.ROOT).contains("text/html");
        String lastSegment = path.substring(path.lastIndexOf('/') + 1);
        if (navigationMethod && path.startsWith("/operator/")
                && (path.equals("/operator/") || (htmlNavigation && !lastSegment.contains(".")))) {
            request.getRequestDispatcher("/operator/index.html").forward(request, response);
            return;
        }
        chain.doFilter(request, response);
    }
}
