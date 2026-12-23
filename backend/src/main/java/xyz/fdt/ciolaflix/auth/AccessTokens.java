package xyz.fdt.ciolaflix.auth;

import com.nimbusds.jose.jwk.source.ImmutableSecret;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.Optional;
import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.oauth2.jwt.JwtIssuerValidator;
import org.springframework.security.oauth2.jwt.JwtTimestampValidator;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.stereotype.Component;
import xyz.fdt.ciolaflix.api.model.UserRole;
import xyz.fdt.ciolaflix.shared.AccessTokenVerifier;
import xyz.fdt.ciolaflix.shared.CurrentUser;

/** Short-lived JWTs, signed and read only by this service. */
@Component
class AccessTokens implements AccessTokenVerifier {

    private static final String ISSUER = "ciolaflix";
    private static final String ROLE = "role";

    private final JwtEncoder encoder;
    private final NimbusJwtDecoder decoder;
    private final Duration ttl;
    private final UserRepository users;

    AccessTokens(SessionProperties properties, UserRepository users) {
        SecretKey key = new SecretKeySpec(properties.jwtSecret().getBytes(StandardCharsets.UTF_8), "HmacSHA256");
        encoder = new NimbusJwtEncoder(new ImmutableSecret<>(key));
        decoder = NimbusJwtDecoder.withSecretKey(key).macAlgorithm(MacAlgorithm.HS256).build();
        decoder.setJwtValidator(new DelegatingOAuth2TokenValidator<>(
                new JwtTimestampValidator(Duration.ZERO), new JwtIssuerValidator(ISSUER)));
        ttl = properties.accessTtl();
        this.users = users;
    }

    /** Reads the role from the database again, so a revocation applies from the next renewal at the latest. */
    String issue(Long userId) {
        String role = users.findById(userId).orElseThrow(CurrentUser::unauthenticated).getRole().getValue();
        Instant now = Instant.now();
        JwtClaimsSet claims = JwtClaimsSet.builder().issuer(ISSUER).subject(userId.toString()).claim(ROLE, role).issuedAt(now)
                .expiresAt(now.plus(ttl)).build();
        return encoder.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims))
                .getTokenValue();
    }

    @Override
    public Optional<CurrentUser> verify(String token) {
        try {
            Jwt jwt = decoder.decode(token);
            return Optional.of(new CurrentUser(Long.valueOf(jwt.getSubject()),
                    UserRole.fromValue(jwt.getClaimAsString(ROLE))));
        } catch (JwtException | IllegalArgumentException e) {
            return Optional.empty();
        }
    }
}
