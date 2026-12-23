package xyz.fdt.ciolaflix.auth;

import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.UuidGenerator;

/** One sign-in on one device. The session is open as long as the row exists and {@code expiresAt} has not passed. */
@Entity
@Table(name = "sessions")
class Session {

    @Id
    @GeneratedValue
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private User user;
    private boolean remember;
    private Instant createdAt;
    private Instant expiresAt;

    protected Session() {
    }

    Session(User user, boolean remember, Instant createdAt, Instant expiresAt) {
        this.user = user;
        this.remember = remember;
        this.createdAt = createdAt;
        this.expiresAt = expiresAt;
    }

    public UUID getId() {
        return id;
    }

    User getUser() {
        return user;
    }

    boolean isRemember() {
        return remember;
    }

    Instant getExpiresAt() {
        return expiresAt;
    }
}
