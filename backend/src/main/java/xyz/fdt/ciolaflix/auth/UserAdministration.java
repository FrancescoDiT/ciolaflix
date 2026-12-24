package xyz.fdt.ciolaflix.auth;

import java.util.UUID;
import org.hibernate.exception.ConstraintViolationException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;
import xyz.fdt.ciolaflix.api.model.CreateUserRequest;
import xyz.fdt.ciolaflix.api.model.ErrorCode;
import xyz.fdt.ciolaflix.api.model.UpdateUserRequest;
import xyz.fdt.ciolaflix.shared.ApiException;
import xyz.fdt.ciolaflix.shared.CurrentUser;
import xyz.fdt.ciolaflix.shared.RetryOnDeadlock;
import xyz.fdt.ciolaflix.shared.Role;
import xyz.fdt.ciolaflix.shared.SecurityLog;

/**
 * What administrators do to the accounts of others; {@link Role#canManage} says to which ones. Passwords are hashed
 * outside the transactions, as in AuthService.
 */
@Service
@RetryOnDeadlock
public class UserAdministration {

    private final UserRepository users;
    private final Passwords passwords;
    private final Sessions sessions;
    private final TransactionTemplate transactions;

    UserAdministration(UserRepository users, Passwords passwords, Sessions sessions,
            TransactionTemplate transactions) {
        this.users = users;
        this.passwords = passwords;
        this.sessions = sessions;
        this.transactions = transactions;
    }

    public User create(CurrentUser me, CreateUserRequest request) {
        // Left out they have a default; an explicit null passes the generated checks
        if (request.getRole() == null) {
            throw ApiException.invalidField("role", "NotNull");
        }
        if (request.getPreferredLocale() == null) {
            throw ApiException.invalidField("preferredLocale", "NotNull");
        }
        Role role = Role.valueOf(request.getRole().name());
        requireHigherRole(me, "Creating an account with role " + role, role);
        String hash = hash(request.getPassword());
        User user = new User(request.getEmail(), hash, User.requireName("firstName", request.getFirstName()),
                User.requireName("lastName", request.getLastName()),
                UserMapper.toLanguage(request.getPreferredLocale()), role);
        try {
            users.saveAndFlush(user);
        } catch (DataIntegrityViolationException e) {
            if (isDuplicateEmail(e)) {
                throw new ApiException(HttpStatus.CONFLICT, ErrorCode.EMAIL_TAKEN, "Email already registered", e);
            }
            throw e;
        }
        SecurityLog.allowed("Creating account " + user.getId() + " with role " + role, me.id());
        return user;
    }

    public User rename(CurrentUser me, UUID id, UpdateUserRequest request) {
        if (request.getFirstName() == null && request.getLastName() == null) {
            throw ApiException.invalidField("body", "NotEmpty");
        }
        String action = "Renaming account " + id;
        User renamed = transactions.execute(tx -> {
            User user = lock(me, action, id);
            if (request.getFirstName() != null) {
                user.setFirstName(User.requireName("firstName", request.getFirstName()));
            }
            if (request.getLastName() != null) {
                user.setLastName(User.requireName("lastName", request.getLastName()));
            }
            return user;
        });
        SecurityLog.allowed(action, me.id());
        return renamed;
    }

    /** Whoever was in the account is out, its owner included, until they sign in with the new password. */
    public void setPassword(CurrentUser me, UUID id, String password) {
        String action = "Setting the password of account " + id;
        String hash = hash(password);
        transactions.executeWithoutResult(tx -> {
            lock(me, action, id).setPasswordHash(hash);
            sessions.closeAll(id);
        });
        SecurityLog.allowed(action, me.id());
    }

    public void delete(CurrentUser me, UUID id) {
        String action = "Deleting account " + id;
        transactions.executeWithoutResult(tx -> {
            User user = lock(me, action, id);
            users.remove(id);
            users.removeOldCopy(user.getEmail());
        });
        SecurityLog.allowed(action, me.id());
    }

    private User lock(CurrentUser me, String action, UUID id) {
        User user = users.findForUpdate(id).orElseThrow(() -> ApiException.notFound("No such user"));
        requireHigherRole(me, action, user.getRole());
        return user;
    }

    private static void requireHigherRole(CurrentUser me, String action, Role role) {
        if (!me.role().canManage(role)) {
            SecurityLog.denied(action, me.id());
            throw new ApiException(HttpStatus.FORBIDDEN, ErrorCode.FORBIDDEN, "Insufficient role");
        }
    }

    private String hash(String password) {
        if (Passwords.tooLong(password)) {
            throw ApiException.invalidField("password", "Size");
        }
        return passwords.hash(password);
    }

    private static boolean isDuplicateEmail(DataIntegrityViolationException e) {
        return e.getCause() instanceof ConstraintViolationException violation
                && "uk_users_email".equals(violation.getConstraintName());
    }
}
