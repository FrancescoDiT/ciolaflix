package xyz.fdt.ciolaflix.auth;

import com.nimbusds.jose.jwk.source.ImmutableSecret;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtAudienceValidator;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.oauth2.jwt.JwtIssuerValidator;
import org.springframework.security.oauth2.jwt.JwtTimestampValidator;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.stereotype.Component;
import xyz.fdt.ciolaflix.shared.AccessTokenVerifier;
import xyz.fdt.ciolaflix.shared.CurrentUser;

/**
 * Short-lived JWTs, signed and read only by this service. They say who the user is and in which session, nothing else:
 * whether the session is still open and which role the user has come from the database.
 */
@Component
class AccessTokens implements AccessTokenVerifier {

    private record Claims(UUID userId, UUID sessionId) {
    }

    private static final String ISSUER = "ciolaflix";
    private static final String AUDIENCE = "ciolaflix-api";
    private static final String SESSION = "sid";

    private final JwtEncoder encoder;
    private final NimbusJwtDecoder decoder;
    private final Duration ttl;
    private final SessionRepository sessions;

    AccessTokens(SessionProperties properties, SessionRepository sessions) {
        SecretKey key = new SecretKeySpec(properties.jwtSecret().getBytes(StandardCharsets.UTF_8), "HmacSHA256");
        encoder = new NimbusJwtEncoder(new ImmutableSecret<>(key));
        decoder = NimbusJwtDecoder.withSecretKey(key).macAlgorithm(MacAlgorithm.HS256).build();
        decoder.setJwtValidator(new DelegatingOAuth2TokenValidator<>(new JwtTimestampValidator(Duration.ZERO),
                new JwtIssuerValidator(ISSUER), new JwtAudienceValidator(AUDIENCE)));
        ttl = properties.accessTtl();
        this.sessions = sessions;
    }

    String issue(OpenSession session) {
        Instant now = Instant.now();
        JwtClaimsSet claims = JwtClaimsSet.builder().issuer(ISSUER).audience(List.of(AUDIENCE))
                .subject(session.userId().toString()).claim(SESSION, session.id().toString()).issuedAt(now)
                .expiresAt(now.plus(ttl)).build();
        return encoder.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims))
                .getTokenValue();
    }

    @Override
    public Optional<CurrentUser> verify(String token) {
        return read(token).flatMap(claims -> sessions.findUser(claims.sessionId(), claims.userId(), Instant.now()));
    }

    /** The session the token belongs to, open or not. */
    Optional<UUID> sessionId(String token) {
        return read(token).map(Claims::sessionId);
    }

    private Optional<Claims> read(String token) {
        try {
            Jwt jwt = decoder.decode(token);
            return Optional.of(new Claims(UUID.fromString(jwt.getSubject()),
                    UUID.fromString(jwt.getClaimAsString(SESSION))));
        } catch (JwtException | IllegalArgumentException e) {
            return Optional.empty();
        }
    }
}
