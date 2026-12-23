package xyz.fdt.ciolaflix.auth;

import java.nio.charset.StandardCharsets;
import java.util.Locale;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.PessimisticLockingFailureException;
import org.springframework.http.HttpStatus;
import org.springframework.resilience.annotation.Retryable;
import org.springframework.security.crypto.factory.PasswordEncoderFactories;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import xyz.fdt.ciolaflix.api.model.ErrorCode;
import xyz.fdt.ciolaflix.api.model.LoginRequest;
import xyz.fdt.ciolaflix.api.model.SignupRequest;
import xyz.fdt.ciolaflix.shared.ApiException;

/** InnoDB può scegliere come vittima di un deadlock una scrittura legittima: in quel caso si ripete la transazione. */
@Service
@Retryable(includes = PessimisticLockingFailureException.class, maxRetries = 4, delay = 20, jitter = 20)
class AuthService {

    record Session(User user, RefreshTokens.Issued refreshToken) {
    }

    private static final int BCRYPT_MAX_BYTES = 72;

    private final PasswordEncoder encoder = PasswordEncoderFactories.createDelegatingPasswordEncoder();
    private final String unknownUserHash = encoder.encode("unknown-user");
    private final UserRepository users;
    private final RefreshTokens refreshTokens;

    AuthService(UserRepository users, RefreshTokens refreshTokens) {
        this.users = users;
        this.refreshTokens = refreshTokens;
    }

    @Transactional
    public Session signup(SignupRequest request) {
        if (tooLong(request.getPassword())) {
            throw ApiException.invalidField("password", "Size");
        }
        User user = new User(request.getEmail(), encoder.encode(request.getPassword()),
                User.requireName("firstName", request.getFirstName()),
                User.requireName("lastName", request.getLastName()), request.getPreferredLocale());
        try {
            users.saveAndFlush(user);
        } catch (DataIntegrityViolationException e) {
            throw new ApiException(HttpStatus.CONFLICT, ErrorCode.EMAIL_TAKEN, "Email already registered", e);
        }
        return new Session(user, refreshTokens.open(user.getId(), false));
    }

    /** Il confronto con l'hash avviene anche per email ignote, così i tempi non rivelano quali esistono. */
    @Transactional
    public Session login(LoginRequest request) {
        User user = users.findByEmail(normalize(request.getEmail())).orElse(null);
        boolean matches = !tooLong(request.getPassword())
                && encoder.matches(request.getPassword(), user == null ? unknownUserHash : user.getPasswordHash());
        if (user == null || !matches) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, ErrorCode.BAD_CREDENTIALS, "Wrong email or password");
        }
        return new Session(user, refreshTokens.open(user.getId(), Boolean.TRUE.equals(request.getRememberMe())));
    }

    @Transactional
    public void createAdmin(String email, String password) {
        if (tooLong(password)) {
            throw new IllegalStateException("The administrator password must not exceed 72 bytes");
        }
        users.save(User.admin(email, encoder.encode(password)));
    }

    static String normalize(String email) {
        return email.strip().toLowerCase(Locale.ROOT);
    }

    private static boolean tooLong(String password) {
        return password.getBytes(StandardCharsets.UTF_8).length > BCRYPT_MAX_BYTES;
    }
}
