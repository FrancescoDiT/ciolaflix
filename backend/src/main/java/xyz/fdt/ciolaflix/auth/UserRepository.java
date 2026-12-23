package xyz.fdt.ciolaflix.auth;

import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByEmail(String email);

    /** The text must be passed in lowercase; empty matches everyone. */
    @Query("""
            select u from User u
            where locate(:text, lower(concat(u.email, ' ', u.firstName, ' ', u.lastName))) > 0
            order by u.id desc
            """)
    Page<User> search(String text, Pageable page);
}
