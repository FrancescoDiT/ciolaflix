package xyz.fdt.ciolaflix.auth;

import java.util.Locale;
import org.hibernate.exception.ConstraintViolationException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;
import xyz.fdt.ciolaflix.api.model.ErrorCode;
import xyz.fdt.ciolaflix.api.model.LoginRequest;
import xyz.fdt.ciolaflix.api.model.SignupRequest;
import xyz.fdt.ciolaflix.shared.ApiException;
import xyz.fdt.ciolaflix.shared.RetryOnDeadlock;
import xyz.fdt.ciolaflix.shared.SecurityLog;

/** Passwords are hashed outside the transactions: it is slow, and would keep a database connection busy meanwhile. */
@Service
@RetryOnDeadlock
class AuthService {

    record SignedIn(User user, OpenSession session) {
    }

    private final UserRepository users;
    private final Passwords passwords;
    private final Sessions sessions;
    private final TransactionTemplate transactions;

    AuthService(UserRepository users, Passwords passwords, Sessions sessions, TransactionTemplate transactions) {
        this.users = users;
        this.passwords = passwords;
        this.sessions = sessions;
        this.transactions = transactions;
    }

    public SignedIn signup(SignupRequest request) {
        if (Passwords.tooLong(request.getPassword())) {
            throw ApiException.invalidField("password", "Size");
        }
        User user = new User(request.getEmail(), passwords.hash(request.getPassword()),
                User.requireName("firstName", request.getFirstName()),
                User.requireName("lastName", request.getLastName()),
                UserMapper.toLanguage(request.getPreferredLocale()));
        SignedIn signedIn;
        try {
            signedIn = transactions.execute(tx -> new SignedIn(users.saveAndFlush(user), sessions.open(user, false)));
        } catch (DataIntegrityViolationException e) {
            if (isDuplicateEmail(e)) {
                throw new ApiException(HttpStatus.CONFLICT, ErrorCode.EMAIL_TAKEN, "Email already registered", e);
            }
            throw e;
        }
        SecurityLog.allowed("Sign-up", user.getId());
        return signedIn;
    }

    public SignedIn login(LoginRequest request) {
        User user = users.findByEmail(normalize(request.getEmail())).orElse(null);
        boolean remember = Boolean.TRUE.equals(request.getRememberMe());
        SignedIn signedIn = passwords.match(request.getPassword(), user)
                ? transactions.execute(tx -> users.findUnchanged(user.getId(), user.getPasswordHash())
                        .map(current -> new SignedIn(current, sessions.open(current, remember))).orElse(null))
                : null;
        if (signedIn == null) {
            SecurityLog.denied("Login", user == null ? null : user.getId());
            throw new ApiException(HttpStatus.UNAUTHORIZED, ErrorCode.BAD_CREDENTIALS, "Wrong email or password");
        }
        SecurityLog.allowed("Login", user.getId());
        return signedIn;
    }

    public void createAdmin(String email, String password) {
        if (Passwords.tooLong(password)) {
            throw new IllegalStateException("The administrator password must not exceed 72 bytes");
        }
        users.save(User.admin(email, passwords.hash(password)));
    }

    static String normalize(String email) {
        return email.strip().toLowerCase(Locale.ROOT);
    }

    private static boolean isDuplicateEmail(DataIntegrityViolationException e) {
        return e.getCause() instanceof ConstraintViolationException violation
                && "uk_users_email".equals(violation.getConstraintName());
    }
}
