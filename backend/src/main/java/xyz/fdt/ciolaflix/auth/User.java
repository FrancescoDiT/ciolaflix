package xyz.fdt.ciolaflix.auth;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import java.time.Instant;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import xyz.fdt.ciolaflix.api.model.Locale;
import xyz.fdt.ciolaflix.api.model.UserProfile;
import xyz.fdt.ciolaflix.api.model.UserRole;
import xyz.fdt.ciolaflix.shared.ApiException;

@Entity
@Table(name = "users")
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String email;
    private String passwordHash;
    private String firstName;
    private String lastName;
    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    private Locale preferredLocale;
    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    private UserRole role = UserRole.USER;
    private Instant createdAt;
    private Instant updatedAt;

    protected User() {
    }

    public User(String email, String passwordHash, String firstName, String lastName, Locale preferredLocale) {
        this.email = AuthService.normalize(email);
        this.passwordHash = passwordHash;
        this.firstName = firstName;
        this.lastName = lastName;
        this.preferredLocale = preferredLocale;
    }

    static User admin(String email, String passwordHash) {
        User user = new User(email, passwordHash, "Admin", "Ciolaflix", Locale.IT);
        user.role = UserRole.ADMIN;
        return user;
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

    public Long getId() {
        return id;
    }

    public String getEmail() {
        return email;
    }

    public String getPasswordHash() {
        return passwordHash;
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

    public Locale getPreferredLocale() {
        return preferredLocale;
    }

    public void setPreferredLocale(Locale preferredLocale) {
        this.preferredLocale = preferredLocale;
    }

    public UserRole getRole() {
        return role;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public UserProfile toProfile() {
        return new UserProfile(id, email, firstName, lastName, preferredLocale, role);
    }
}
