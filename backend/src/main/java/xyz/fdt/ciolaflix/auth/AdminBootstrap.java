package xyz.fdt.ciolaflix.auth;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.SmartInitializingSingleton;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;
import xyz.fdt.ciolaflix.shared.Role;

/**
 * The account of ADMIN_EMAIL is the superadmin: the only one that no other account creates, so without it a new
 * installation has nobody who can sign in.
 */
@Component
class AdminBootstrap implements SmartInitializingSingleton {

    @ConfigurationProperties("ciolaflix.admin")
    record Credentials(String email, String password) {

        @Override
        public String toString() {
            return "Credentials[hidden]";
        }
    }

    private static final Logger log = LoggerFactory.getLogger(AdminBootstrap.class);
    private static final int MIN_PASSWORD = 12;

    private final Credentials credentials;
    private final UserRepository users;
    private final AuthService auth;

    AdminBootstrap(Credentials credentials, UserRepository users, AuthService auth) {
        this.credentials = credentials;
        this.users = users;
        this.auth = auth;
    }

    @Override
    public void afterSingletonsInstantiated() {
        if (credentials.email().isBlank()) {
            return;
        }
        User existing = users.findByEmail(AuthService.normalize(credentials.email())).orElse(null);
        if (existing == null) {
            if (!credentials.email().contains("@") || credentials.password().length() < MIN_PASSWORD) {
                throw new IllegalStateException("ADMIN_EMAIL must be an email address and ADMIN_PASSWORD must have at "
                        + "least " + MIN_PASSWORD + " characters");
            }
            auth.createSuperadmin(credentials.email(), credentials.password());
            log.info("Superadmin created");
        } else if (existing.getRole() == Role.ADMIN) {
            auth.promoteToSuperadmin(existing);
            log.info("The administrator of ADMIN_EMAIL is now the superadmin");
        } else if (existing.getRole() == Role.USER) {
            log.warn("ADMIN_EMAIL belongs to a regular user, who has not been promoted");
        }
    }
}
