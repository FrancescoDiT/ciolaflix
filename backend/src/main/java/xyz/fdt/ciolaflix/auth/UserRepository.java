package xyz.fdt.ciolaflix.auth;

import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.NativeQuery;
import org.springframework.data.jpa.repository.Query;
import xyz.fdt.ciolaflix.shared.Role;

public interface UserRepository extends JpaRepository<User, UUID> {

    /** What the user list shows: the password hash is not even read. */
    record Summary(UUID id, String email, String firstName, String lastName, Language preferredLocale, Role role,
            Instant createdAt) {
    }

    Optional<User> findByEmail(String email);

    /** The text must be passed in lowercase; empty matches everyone. */
    @Query("""
            select new xyz.fdt.ciolaflix.auth.UserRepository$Summary(u.id, u.email, u.firstName, u.lastName,
                u.preferredLocale, u.role, u.createdAt)
            from User u
            where locate(:text, lower(concat(u.email, ' ', u.firstName, ' ', u.lastName))) > 0
            order by u.createdAt desc, u.id desc
            """)
    Page<Summary> search(String text, Pageable page);

    /**
     * Empty if the password was changed, or the account deleted, after the hash was read. Until the transaction ends
     * neither can happen, so a session opened meanwhile is not missed by whoever closes them all.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select u from User u where u.id = :id and u.passwordHash = :passwordHash")
    Optional<User> findUnchanged(UUID id, String passwordHash);

    /** Until the transaction ends nobody else can change or delete the user, role included. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select u from User u where u.id = :id")
    Optional<User> findForUpdate(UUID id);

    @Modifying
    @Query("update User u set u.role = SUPERADMIN where u.id = :id and u.role = ADMIN")
    void promoteToSuperadmin(UUID id);

    /** The database deletes sessions, lists and progress in cascade. */
    @Modifying
    @Query("delete from User u where u.id = :id")
    void remove(UUID id);

    /** V3 kept a copy of the accounts it converted. To be removed together with the old_* tables. */
    @Modifying
    @NativeQuery("delete from old_users where email = :email")
    void removeOldCopy(String email);
}
