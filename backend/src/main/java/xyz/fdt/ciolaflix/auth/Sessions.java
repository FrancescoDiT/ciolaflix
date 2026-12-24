package xyz.fdt.ciolaflix.auth;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Optional;
import java.util.UUID;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import xyz.fdt.ciolaflix.shared.RetryOnDeadlock;
import xyz.fdt.ciolaflix.shared.SecurityLog;

/**
 * Opens, renews and closes the sessions. The refresh token is opaque and changes on every use: reusing one already used
 * suggests a theft and closes the session, except for a few seconds of tolerance for two tabs renewing together.
 */
@Component
class Sessions {

    private final SessionRepository sessions;
    private final RefreshTokenRepository tokens;
    private final AttemptLimiter limiter;
    private final SessionProperties properties;
    private final SecureRandom random = new SecureRandom();

    Sessions(SessionRepository sessions, RefreshTokenRepository tokens, AttemptLimiter limiter,
            SessionProperties properties) {
        this.sessions = sessions;
        this.tokens = tokens;
        this.limiter = limiter;
        this.properties = properties;
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public OpenSession open(User user, boolean remember) {
        Instant now = Instant.now();
        Duration maxAge = remember ? properties.rememberMaxAge() : properties.maxAge();
        return issue(sessions.save(new Session(user, remember, now, now.plus(maxAge))), now);
    }

    /** Empty if the session is no longer valid. After a theft too: an exception would undo the closing. */
    @RetryOnDeadlock
    @Transactional
    public Optional<OpenSession> renew(String refreshToken) {
        String hash = hash(refreshToken);
        Instant now = Instant.now();
        // The session is locked first, so renewals and logout queue up instead of deadlocking
        Session session = tokens.findSessionId(hash).flatMap(id -> sessions.findOpenForUpdate(id, now)).orElse(null);
        RefreshToken token = session == null ? null : tokens.findByTokenHash(hash).orElse(null);
        if (token == null || !token.getExpiresAt().isAfter(now)) {
            return Optional.empty();
        }
        if (token.getUsedAt() != null && token.getUsedAt().plus(properties.reuseGrace()).isBefore(now)) {
            SecurityLog.denied("Reused refresh token", session.getUser().getId());
            sessions.close(session.getId());
            return Optional.empty();
        }
        limiter.beforeRefresh(session.getId());
        if (token.getUsedAt() == null) {
            token.use(now);
        }
        return Optional.of(issue(session, now));
    }

    Optional<UUID> find(String refreshToken) {
        return tokens.findSessionId(hash(refreshToken));
    }

    @RetryOnDeadlock
    @Transactional
    public void close(UUID id) {
        sessions.findById(id).ifPresent(session -> {
            SecurityLog.allowed("Logout", session.getUser().getId());
            sessions.close(id);
        });
    }

    @Transactional
    public void closeOthers(UUID userId, UUID id) {
        sessions.closeOthers(userId, id);
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void closeAll(UUID userId) {
        sessions.closeAll(userId);
    }

    /** Closes them all and opens a new one of the same kind as {@code current}. */
    @Transactional(propagation = Propagation.MANDATORY)
    public OpenSession replaceAll(User user, UUID current) {
        boolean remember = sessions.findById(current).map(Session::isRemember).orElse(false);
        sessions.closeAll(user.getId());
        return open(user, remember);
    }

    @Scheduled(cron = "0 30 4 * * *")
    @RetryOnDeadlock
    @Transactional
    public void deleteExpired() {
        Instant now = Instant.now();
        sessions.deleteExpired(now);
        tokens.deleteExpired(now);
    }

    private OpenSession issue(Session session, Instant now) {
        byte[] bytes = new byte[32];
        random.nextBytes(bytes);
        String value = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        Duration idle = session.isRemember() ? properties.rememberTtl() : properties.refreshTtl();
        Duration left = Duration.between(now, session.getExpiresAt());
        if (left.compareTo(idle) < 0) {
            idle = left;
        }
        tokens.save(new RefreshToken(session, hash(value), now.plus(idle)));
        return new OpenSession(session.getId(), session.getUser().getId(), value, session.isRemember(), idle);
    }

    private static String hash(String value) {
        try {
            return HexFormat.of().formatHex(
                    MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
