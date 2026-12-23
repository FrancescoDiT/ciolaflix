package xyz.fdt.ciolaflix.auth;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Optional;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.PessimisticLockingFailureException;
import org.springframework.resilience.annotation.Retryable;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Opaque tokens, rotated on every use. Each login opens a family: reusing an already consumed token suggests a theft and
 * revokes the whole family, except for a few seconds of tolerance for two tabs renewing together.
 */
@Component
@Retryable(includes = PessimisticLockingFailureException.class, maxRetries = 4, delay = 20, jitter = 20)
class RefreshTokens {

    record Issued(Long userId, String value, boolean remember) {
    }

    private static final Logger log = LoggerFactory.getLogger(RefreshTokens.class);

    private final RefreshTokenRepository repository;
    private final SessionProperties properties;
    private final SecureRandom random = new SecureRandom();

    RefreshTokens(RefreshTokenRepository repository, SessionProperties properties) {
        this.repository = repository;
        this.properties = properties;
    }

    @Transactional
    public Issued open(Long userId, boolean remember) {
        return issue(userId, UUID.randomUUID().toString(), remember);
    }

    /** Empty if the session is no longer valid. Throws no exceptions, which would also roll back the revocation. */
    @Transactional
    public Optional<Issued> rotate(String value) {
        String hash = hash(value);
        Instant now = Instant.now();
        boolean consumed = repository.consume(hash, now) == 1;
        RefreshToken token = repository.findByTokenHash(hash).orElse(null);
        if (token == null) {
            return Optional.empty();
        }
        if (!consumed) {
            if (token.getUsedAt() == null || token.getRevokedAt() != null || !token.getExpiresAt().isAfter(now)) {
                return Optional.empty();
            }
            if (token.getUsedAt().plus(properties.reuseGrace()).isBefore(now)) {
                log.warn("Refresh token reused, revoking the session family of user {}", token.getUserId());
                repository.revokeFamily(token.getFamilyId(), now);
                return Optional.empty();
            }
        }
        return Optional.of(issue(token.getUserId(), token.getFamilyId(), token.isRemember()));
    }

    @Transactional
    public void revoke(String value) {
        repository.findByTokenHash(hash(value))
                .ifPresent(token -> repository.revokeFamily(token.getFamilyId(), Instant.now()));
    }

    @Scheduled(cron = "0 30 4 * * *")
    @Transactional
    public void deleteExpired() {
        repository.deleteExpired(Instant.now());
    }

    private Issued issue(Long userId, String familyId, boolean remember) {
        byte[] bytes = new byte[32];
        random.nextBytes(bytes);
        String value = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        Instant expiresAt = Instant.now().plus(remember ? properties.rememberTtl() : properties.refreshTtl());
        repository.save(new RefreshToken(userId, familyId, hash(value), remember, expiresAt));
        return new Issued(userId, value, remember);
    }

    static String hash(String value) {
        try {
            return HexFormat.of().formatHex(
                    MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
