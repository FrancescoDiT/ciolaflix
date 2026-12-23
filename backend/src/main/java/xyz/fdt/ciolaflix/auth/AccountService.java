package xyz.fdt.ciolaflix.auth;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;
import xyz.fdt.ciolaflix.api.model.ErrorCode;
import xyz.fdt.ciolaflix.shared.ApiException;
import xyz.fdt.ciolaflix.shared.CurrentUser;
import xyz.fdt.ciolaflix.shared.RetryOnDeadlock;
import xyz.fdt.ciolaflix.shared.Role;
import xyz.fdt.ciolaflix.shared.SecurityLog;

/** Sensitive operations on one's own account. Passwords are hashed outside the transactions, as in AuthService. */
@Service
@RetryOnDeadlock
public class AccountService {

    private final UserRepository users;
    private final Passwords passwords;
    private final Sessions sessions;
    private final TransactionTemplate transactions;

    AccountService(UserRepository users, Passwords passwords, Sessions sessions, TransactionTemplate transactions) {
        this.users = users;
        this.passwords = passwords;
        this.sessions = sessions;
        this.transactions = transactions;
    }

    /** Whoever had got into the account is out: only the returned session is left. */
    public OpenSession changePassword(CurrentUser me, String currentPassword, String newPassword) {
        if (Passwords.tooLong(newPassword)) {
            throw ApiException.invalidField("newPassword", "Size");
        }
        User confirmed = find(me);
        confirm("Password change", confirmed, currentPassword);
        String newHash = passwords.hash(newPassword);
        return transactions.execute(tx -> {
            User user = lock(confirmed);
            user.setPasswordHash(newHash);
            return sessions.replaceAll(user, me.sessionId());
        });
    }

    public void closeOtherSessions(CurrentUser me) {
        sessions.closeOthers(me.id(), me.sessionId());
        SecurityLog.allowed("Closing the other sessions", me.id());
    }

    public void delete(CurrentUser me, String password) {
        User user = find(me);
        if (user.getRole() == Role.ADMIN) {
            SecurityLog.denied("Account deletion", user.getId());
            throw new ApiException(HttpStatus.FORBIDDEN, ErrorCode.FORBIDDEN,
                    "Administrators cannot delete their own account");
        }
        confirm("Account deletion", user, password);
        transactions.executeWithoutResult(tx -> {
            lock(user);
            users.remove(user.getId());
            users.removeOldCopy(user.getEmail());
        });
    }

    private User find(CurrentUser me) {
        return users.findById(me.id()).orElseThrow(CurrentUser::unauthenticated);
    }

    /** The password that was confirmed must still be the current one. */
    private User lock(User confirmed) {
        return users.findUnchanged(confirmed.getId(), confirmed.getPasswordHash())
                .orElseThrow(AccountService::wrongPassword);
    }

    private void confirm(String action, User user, String password) {
        if (!passwords.match(password, user)) {
            SecurityLog.denied(action, user.getId());
            throw wrongPassword();
        }
        SecurityLog.allowed(action, user.getId());
    }

    private static ApiException wrongPassword() {
        return new ApiException(HttpStatus.UNAUTHORIZED, ErrorCode.BAD_CREDENTIALS, "Wrong password");
    }
}
