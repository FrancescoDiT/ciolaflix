package xyz.fdt.ciolaflix.auth;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

interface RefreshTokenRepository extends JpaRepository<RefreshToken, Long> {

    Optional<RefreshToken> findByTokenHash(String tokenHash);

    @Query("select t.session.id from RefreshToken t where t.tokenHash = :tokenHash")
    Optional<UUID> findSessionId(String tokenHash);

    @Modifying
    @Query("delete from RefreshToken t where t.expiresAt <= :now")
    void deleteExpired(Instant now);
}
