package xyz.fdt.ciolaflix.auth;

import java.nio.charset.StandardCharsets;
import org.springframework.security.crypto.factory.PasswordEncoderFactories;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

@Component
class Passwords {

    private static final int BCRYPT_MAX_BYTES = 72;

    private final PasswordEncoder encoder = PasswordEncoderFactories.createDelegatingPasswordEncoder();
    private final String unknownUserHash = encoder.encode("unknown-user");

    static boolean tooLong(String password) {
        return password.getBytes(StandardCharsets.UTF_8).length > BCRYPT_MAX_BYTES;
    }

    String hash(String password) {
        return encoder.encode(password);
    }

    /** The comparison also runs without a user, so timing does not reveal which emails exist. */
    boolean match(String password, User user) {
        return !tooLong(password)
                && encoder.matches(password, user == null ? unknownUserHash : user.getPasswordHash())
                && user != null;
    }
}
