package xyz.fdt.ciolaflix.auth;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.DynamicUpdate;
import org.hibernate.annotations.UuidGenerator;
import xyz.fdt.ciolaflix.shared.ApiException;
import xyz.fdt.ciolaflix.shared.Role;

/**
 * Updates write only the changed columns: writing them all would give back a role removed while the user was saving their
 * profile.
 */
@Entity
@Table(name = "users")
@DynamicUpdate
public class User {

    @Id
    @GeneratedValue
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;
    private String email;
    private String passwordHash;
    private String firstName;
    private String lastName;
    @Enumerated(EnumType.STRING)
    private Language preferredLocale;
    @Enumerated(EnumType.STRING)
    private Role role;
    private Instant createdAt;
    private Instant updatedAt;

    protected User() {
    }

    public User(String email, String passwordHash, String firstName, String lastName, Language preferredLocale) {
        this(email, passwordHash, firstName, lastName, preferredLocale, Role.USER);
    }

    User(String email, String passwordHash, String firstName, String lastName, Language preferredLocale, Role role) {
        this.email = AuthService.normalize(email);
        this.passwordHash = passwordHash;
        this.firstName = firstName;
        this.lastName = lastName;
        this.preferredLocale = preferredLocale;
        this.role = role;
    }

    /** A name made only of spaces passes the contract's minLength, but it is not a name. */
    public static String requireName(String field, String value) {
        if (value.isBlank()) {
            throw ApiException.invalidField(field, "NotBlank");
        }
        return value.strip();
    }

    @PrePersist
    void onCreate() {
        createdAt = Instant.now();
        updatedAt = createdAt;
    }

    @PreUpdate
    void onUpdate() {
        updatedAt = Instant.now();
    }

    public UUID getId() {
        return id;
    }

    public String getEmail() {
        return email;
    }

    String getPasswordHash() {
        return passwordHash;
    }

    void setPasswordHash(String passwordHash) {
        this.passwordHash = passwordHash;
    }

    public String getFirstName() {
        return firstName;
    }

    public void setFirstName(String firstName) {
        this.firstName = firstName;
    }

    public String getLastName() {
        return lastName;
    }

    public void setLastName(String lastName) {
        this.lastName = lastName;
    }

    public Language getPreferredLocale() {
        return preferredLocale;
    }

    public void setPreferredLocale(Language preferredLocale) {
        this.preferredLocale = preferredLocale;
    }

    public Role getRole() {
        return role;
    }

    Instant getCreatedAt() {
        return createdAt;
    }
}
