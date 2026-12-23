package xyz.fdt.ciolaflix.auth;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.SmartInitializingSingleton;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;
import xyz.fdt.ciolaflix.api.model.UserRole;

/**
 * Crea il primo amministratore. Avviene prima che il server accetti richieste, così nessuno può registrarsi per primo
 * con quell'email.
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
            auth.createAdmin(credentials.email(), credentials.password());
            log.info("First administrator created");
        } else if (existing.getRole() != UserRole.ADMIN) {
            log.warn("ADMIN_EMAIL belongs to a regular user, who has not been promoted");
        }
    }
}
