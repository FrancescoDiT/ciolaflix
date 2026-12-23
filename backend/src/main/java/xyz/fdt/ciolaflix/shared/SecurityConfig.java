package xyz.fdt.ciolaflix.shared;

import jakarta.servlet.DispatcherType;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.access.AccessDeniedHandler;
import org.springframework.security.web.authentication.AnonymousAuthenticationFilter;
import org.springframework.security.web.authentication.session.NullAuthenticatedSessionStrategy;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.security.web.csrf.CsrfException;
import org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter.ReferrerPolicy;
import org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher;
import org.springframework.security.web.util.matcher.OrRequestMatcher;
import org.springframework.security.web.util.matcher.RequestMatcher;
import org.springframework.web.servlet.HandlerExceptionResolver;
import tools.jackson.databind.json.JsonMapper;
import xyz.fdt.ciolaflix.api.model.ErrorCode;

/** There is a single origin, behind the same proxy: no CORS configuration is needed. */
@Configuration
class SecurityConfig {

    private static final String API = WebConfig.API_PREFIX;

    private static final RequestMatcher PUBLIC = new OrRequestMatcher(
            route(null, "/actuator/health/**"),
            route(null, API + "/auth/**"),
            route(HttpMethod.GET, API + "/catalog/**"),
            route(HttpMethod.GET, API + "/playback/**"));

    @Bean
    SecurityFilterChain api(HttpSecurity http, JsonMapper mapper, AccessTokenVerifier verifier,
            @Qualifier("handlerExceptionResolver") HandlerExceptionResolver errorResolver,
            @Value("${ciolaflix.cookies.secure}") boolean secureCookies) throws Exception {
        CookieCsrfTokenRepository csrfCookie = CookieCsrfTokenRepository.withHttpOnlyFalse();
        csrfCookie.setCookieCustomizer(cookie -> cookie.path("/").sameSite("Lax").secure(secureCookies));

        return http
                .authorizeHttpRequests(requests -> requests
                        .dispatcherTypeMatchers(DispatcherType.ERROR).permitAll()
                        .requestMatchers(PUBLIC).permitAll()
                        .requestMatchers(API + "/admin/**").hasRole(Role.ADMIN.name())
                        .anyRequest().authenticated())
                // By default every request with an access token, which Spring takes for a login, would replace the CSRF token
                // and refuse the writes sent in the meantime
                .csrf(csrf -> csrf.spa().csrfTokenRepository(csrfCookie)
                        .sessionAuthenticationStrategy(new NullAuthenticatedSessionStrategy()))
                .headers(headers -> headers
                        .contentSecurityPolicy(csp -> csp.policyDirectives(
                                "default-src 'none'; frame-ancestors 'none'"))
                        .referrerPolicy(referrer -> referrer.policy(ReferrerPolicy.NO_REFERRER)))
                .addFilterBefore(new AccessTokenFilter(verifier, PUBLIC, errorResolver),
                        AnonymousAuthenticationFilter.class)
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .exceptionHandling(errors -> errors
                        .authenticationEntryPoint(entryPoint(mapper))
                        .accessDeniedHandler(accessDenied(mapper)))
                .requestCache(AbstractHttpConfigurer::disable)
                .formLogin(AbstractHttpConfigurer::disable)
                .httpBasic(AbstractHttpConfigurer::disable)
                .logout(AbstractHttpConfigurer::disable)
                .build();
    }

    /** Login has its own path: this keeps Spring Boot from creating a default user with its password in the logs. */
    @Bean
    AuthenticationManager noDefaultUser() {
        return authentication -> {
            throw new BadCredentialsException("Unsupported");
        };
    }

    private static RequestMatcher route(HttpMethod method, String pattern) {
        return PathPatternRequestMatcher.withDefaults().matcher(method, pattern);
    }

    private static AuthenticationEntryPoint entryPoint(JsonMapper mapper) {
        return (request, response, ex) -> Problems.write(mapper, request, response, HttpStatus.UNAUTHORIZED,
                ErrorCode.UNAUTHENTICATED, "Authentication required");
    }

    private static AccessDeniedHandler accessDenied(JsonMapper mapper) {
        return (request, response, ex) -> {
            if (ex instanceof CsrfException) {
                Problems.write(mapper, request, response, HttpStatus.FORBIDDEN, ErrorCode.CSRF_INVALID,
                        "Missing or invalid CSRF token");
            } else {
                SecurityLog.denied("Restricted route", CurrentUser.require().id());
                Problems.write(mapper, request, response, HttpStatus.FORBIDDEN, ErrorCode.FORBIDDEN,
                        "Insufficient role");
            }
        };
    }
}
