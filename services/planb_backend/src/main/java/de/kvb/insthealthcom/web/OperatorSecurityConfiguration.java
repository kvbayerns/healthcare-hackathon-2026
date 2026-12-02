package de.kvb.insthealthcom.web;

import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.provisioning.InMemoryUserDetailsManager;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.crypto.factory.PasswordEncoderFactories;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtValidators;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtGrantedAuthoritiesConverter;
import org.springframework.security.oauth2.server.resource.web.authentication.BearerTokenAuthenticationFilter;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;
import org.springframework.security.web.authentication.www.BasicAuthenticationFilter;

@Configuration(proxyBeanMethods = false)
@EnableWebSecurity
@EnableConfigurationProperties(OperatorOidcProperties.class)
public class OperatorSecurityConfiguration {
    private static final String OPERATOR_ROLE = "operator";
    private static final String OPERATOR_API_CLIENT = "operator-api";
    private static final String OIDC_MODE_HEADER = "X-Operator-Auth";

    @Bean
    PasswordEncoder staffPasswordEncoder() {
        return PasswordEncoderFactories.createDelegatingPasswordEncoder();
    }

    @Bean
    UserDetailsService legacyStaffUsers(
            @org.springframework.beans.factory.annotation.Value("${staff.auth.username:}") String username,
            @org.springframework.beans.factory.annotation.Value("${staff.auth.password:}") String password,
            PasswordEncoder encoder) {
        if (username.isBlank() || password.isBlank() || username.contains(":")) {
            return new InMemoryUserDetailsManager();
        }
        return new InMemoryUserDetailsManager(User.withUsername(username)
                .password(encoder.encode(password))
                .roles("OPERATOR")
                .build());
    }

    @Bean
    @ConditionalOnProperty(prefix = "operator.oidc", name = "enabled", havingValue = "true")
    @ConditionalOnMissingBean(JwtDecoder.class)
    JwtDecoder operatorJwtDecoder(OperatorOidcProperties properties) {
        if (properties.authority().isBlank() || properties.clientId().isBlank()
                || properties.issuerUri().isBlank() || properties.jwkSetUri().isBlank()
                || properties.audience().isBlank()) {
            throw new IllegalStateException("OPERATOR_OIDC_AUTHORITY, OPERATOR_OIDC_CLIENT_ID, "
                    + "OPERATOR_OIDC_ISSUER_URI, OPERATOR_OIDC_JWK_SET_URI and OPERATOR_OIDC_AUDIENCE "
                    + "are required when OIDC is enabled");
        }
        NimbusJwtDecoder decoder = NimbusJwtDecoder.withJwkSetUri(properties.jwkSetUri()).build();
        OAuth2TokenValidator<Jwt> audience = token -> token.getAudience().contains(properties.audience())
                ? OAuth2TokenValidatorResult.success()
                : OAuth2TokenValidatorResult.failure(new OAuth2Error("invalid_token", "Missing operator API audience", null));
        decoder.setJwtValidator(new DelegatingOAuth2TokenValidator<>(
                JwtValidators.createDefaultWithIssuer(properties.issuerUri()), audience));
        return decoder;
    }

    @Bean
    JwtAuthenticationConverter operatorJwtAuthenticationConverter() {
        JwtGrantedAuthoritiesConverter scopes = new JwtGrantedAuthoritiesConverter();
        JwtAuthenticationConverter converter = new JwtAuthenticationConverter();
        converter.setJwtGrantedAuthoritiesConverter(jwt -> {
            Set<GrantedAuthority> authorities = new LinkedHashSet<>();
            Collection<GrantedAuthority> scopeAuthorities = scopes.convert(jwt);
            if (scopeAuthorities != null) authorities.addAll(scopeAuthorities);
            Object resourceAccessClaim = jwt.getClaims().get("resource_access");
            if (resourceAccessClaim instanceof Map<?, ?> resourceAccess
                    && resourceAccess.get(OPERATOR_API_CLIENT) instanceof Map<?, ?> client
                    && client.get("roles") instanceof Iterable<?> roles) {
                for (Object role : roles) {
                    if (OPERATOR_ROLE.equals(role)) {
                        authorities.add(new SimpleGrantedAuthority("ROLE_OPERATOR"));
                        break;
                    }
                }
            }
            return new ArrayList<>(authorities);
        });
        return converter;
    }

    @Bean
    @Order(1)
    SecurityFilterChain practiceSecurityChain(HttpSecurity http) throws Exception {
        http.securityMatcher(OperatorSecurityConfiguration::isPracticeRequest)
                .csrf(AbstractHttpConfigurer::disable)
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .requestCache(AbstractHttpConfigurer::disable)
                .authorizeHttpRequests(authorize -> authorize
                        .requestMatchers(HttpMethod.POST, "/auth/login").permitAll()
                        .anyRequest().access((authentication, context) ->
                                new org.springframework.security.authorization.AuthorizationDecision(
                                        context.getRequest().getAttribute("authenticatedPractice") instanceof String)));
        return http.build();
    }

    @Bean
    @Order(2)
    @ConditionalOnProperty(prefix = "operator.oidc", name = "enabled", havingValue = "true")
    SecurityFilterChain operatorOidcSecurityChain(
            HttpSecurity http, JwtAuthenticationConverter operatorJwtAuthenticationConverter) throws Exception {
        AuthenticationEntryPoint entryPoint = new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED);
        http.securityMatcher(OperatorSecurityConfiguration::isOidcStaffRequest)
                .csrf(AbstractHttpConfigurer::disable)
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .requestCache(AbstractHttpConfigurer::disable)
                .authorizeHttpRequests(authorize -> authorize.anyRequest().hasRole("OPERATOR"))
                .oauth2ResourceServer(resource -> resource
                        .authenticationEntryPoint(entryPoint)
                        .jwt(jwt -> jwt.jwtAuthenticationConverter(operatorJwtAuthenticationConverter)))
                .exceptionHandling(exceptions -> exceptions.authenticationEntryPoint(entryPoint))
                .addFilterAfter(new StaffWriteGuardFilter(), BearerTokenAuthenticationFilter.class);
        return http.build();
    }

    @Bean
    @Order(3)
    SecurityFilterChain legacyStaffSecurityChain(HttpSecurity http, OperatorOidcProperties properties) throws Exception {
        AuthenticationEntryPoint entryPoint = legacyBasicEntryPoint();
        http.securityMatcher(request -> isLegacyStaffRequest(request, properties.enabled()))
                .csrf(AbstractHttpConfigurer::disable)
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .requestCache(AbstractHttpConfigurer::disable)
                .authorizeHttpRequests(authorize -> authorize.anyRequest().hasRole("OPERATOR"))
                .httpBasic(basic -> basic.authenticationEntryPoint(entryPoint))
                .exceptionHandling(exceptions -> exceptions.authenticationEntryPoint(entryPoint))
                .addFilterAfter(new StaffWriteGuardFilter(), BasicAuthenticationFilter.class);
        return http.build();
    }

    @Bean
    @Order(4)
    SecurityFilterChain publicApplicationSecurityChain(HttpSecurity http) throws Exception {
        http.authorizeHttpRequests(authorize -> authorize.anyRequest().permitAll());
        return http.build();
    }

    private static AuthenticationEntryPoint legacyBasicEntryPoint() {
        return (request, response, exception) -> {
            if (!"XMLHttpRequest".equals(request.getHeader("X-Requested-With"))) {
                response.setHeader("WWW-Authenticate", "Basic realm=\"Plan B staff\"");
            }
            response.setStatus(HttpStatus.UNAUTHORIZED.value());
        };
    }

    private static boolean isPracticeRequest(HttpServletRequest request) {
        String path = request.getServletPath();
        return path.equals("/api/practice") || path.startsWith("/api/practice/")
                || ("POST".equals(request.getMethod()) && path.equals("/api/status"))
                || ("POST".equals(request.getMethod()) && path.equals("/auth/login"))
                || path.equals("/auth/me") || path.equals("/auth/logout");
    }


    private static boolean isOidcStaffRequest(HttpServletRequest request) {
        return isStaffApiPath(request) && request.getHeader(OIDC_MODE_HEADER) != null;
    }

    private static boolean isLegacyStaffRequest(HttpServletRequest request, boolean oidcEnabled) {
        String path = request.getServletPath();
        return (isStaffApiPath(request) && (!oidcEnabled || request.getHeader(OIDC_MODE_HEADER) == null))
                || path.equals("/auth/staff");
    }

    private static boolean isStaffApiPath(HttpServletRequest request) {
        String path = request.getServletPath();
        return path.equals("/api") || path.startsWith("/api/");
    }
}
