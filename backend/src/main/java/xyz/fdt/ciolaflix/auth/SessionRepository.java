package xyz.fdt.ciolaflix.auth;

import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import xyz.fdt.ciolaflix.shared.CurrentUser;

/** Deleting a session also deletes its refresh tokens, in cascade. */
interface SessionRepository extends JpaRepository<Session, UUID> {

    @Query("""
            select new xyz.fdt.ciolaflix.shared.CurrentUser(u.id, s.id, u.role)
            from Session s join s.user u
            where s.id = :id and u.id = :userId and s.expiresAt > :now
            """)
    Optional<CurrentUser> findUser(UUID id, UUID userId, Instant now);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from Session s where s.id = :id and s.expiresAt > :now")
    Optional<Session> findOpenForUpdate(UUID id, Instant now);

    @Modifying
    @Query("delete from Session s where s.id = :id")
    void close(UUID id);

    @Modifying
    @Query("delete from Session s where s.user.id = :userId and s.id <> :id")
    void closeOthers(UUID userId, UUID id);

    @Modifying
    @Query("delete from Session s where s.user.id = :userId")
    void closeAll(UUID userId);

    @Modifying
    @Query("delete from Session s where s.expiresAt <= :now")
    void deleteExpired(Instant now);
}
