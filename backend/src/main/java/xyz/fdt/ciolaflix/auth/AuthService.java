package xyz.fdt.ciolaflix.auth;

import java.util.Locale;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;
import xyz.fdt.ciolaflix.api.model.ErrorCode;
import xyz.fdt.ciolaflix.api.model.LoginRequest;
import xyz.fdt.ciolaflix.shared.ApiException;
import xyz.fdt.ciolaflix.shared.RetryOnDeadlock;
import xyz.fdt.ciolaflix.shared.Role;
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

    public void createSuperadmin(String email, String password) {
        if (Passwords.tooLong(password)) {
            throw new IllegalStateException("ADMIN_PASSWORD must not exceed 72 bytes");
        }
        users.save(new User(email, passwords.hash(password), "Admin", "Ciolaflix", Language.IT, Role.SUPERADMIN));
    }

    /** Does nothing to whoever is not an administrator. */
    public void promoteToSuperadmin(User admin) {
        transactions.executeWithoutResult(tx -> users.promoteToSuperadmin(admin.getId()));
    }

    static String normalize(String email) {
        return email.strip().toLowerCase(Locale.ROOT);
    }
}
