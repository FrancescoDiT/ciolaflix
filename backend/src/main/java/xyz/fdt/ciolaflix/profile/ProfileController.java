package xyz.fdt.ciolaflix.profile;

import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.RestController;
import xyz.fdt.ciolaflix.api.ProfileApi;
import xyz.fdt.ciolaflix.api.model.ChangePasswordRequest;
import xyz.fdt.ciolaflix.api.model.DeleteAccountRequest;
import xyz.fdt.ciolaflix.api.model.Locale;
import xyz.fdt.ciolaflix.api.model.UpdateProfileRequest;
import xyz.fdt.ciolaflix.api.model.UserProfile;
import xyz.fdt.ciolaflix.auth.AccountService;
import xyz.fdt.ciolaflix.auth.AttemptLimiter;
import xyz.fdt.ciolaflix.auth.OpenSession;
import xyz.fdt.ciolaflix.auth.SessionCookies;
import xyz.fdt.ciolaflix.auth.User;
import xyz.fdt.ciolaflix.auth.UserMapper;
import xyz.fdt.ciolaflix.auth.UserRepository;
import xyz.fdt.ciolaflix.shared.ApiException;
import xyz.fdt.ciolaflix.shared.CurrentUser;

@RestController
class ProfileController implements ProfileApi {

    private final UserRepository users;
    private final AccountService account;
    private final SessionCookies cookies;
    private final AttemptLimiter limiter;

    ProfileController(UserRepository users, AccountService account, SessionCookies cookies, AttemptLimiter limiter) {
        this.users = users;
        this.account = account;
        this.cookies = cookies;
        this.limiter = limiter;
    }

    @Override
    public ResponseEntity<UserProfile> getMe() {
        return ResponseEntity.ok(UserMapper.toProfile(currentUser()));
    }

    @Override
    @Transactional
    public ResponseEntity<UserProfile> updateMe(String csrf, UpdateProfileRequest body) {
        if (body.getFirstName() == null && body.getLastName() == null && body.getPreferredLocale() == null) {
            throw ApiException.invalidField("body", "NotEmpty");
        }
        User user = currentUser();
        if (body.getFirstName() != null) {
            user.setFirstName(User.requireName("firstName", body.getFirstName()));
        }
        if (body.getLastName() != null) {
            user.setLastName(User.requireName("lastName", body.getLastName()));
        }
        if (body.getPreferredLocale() != null) {
            user.setPreferredLocale(UserMapper.toLanguage(Locale.fromValue(body.getPreferredLocale().getValue())));
        }
        return ResponseEntity.ok(UserMapper.toProfile(user));
    }

    @Override
    public ResponseEntity<Void> changePassword(String csrf, ChangePasswordRequest body) {
        CurrentUser me = CurrentUser.require();
        limiter.beforePasswordCheck(me.sessionId());
        OpenSession session = account.changePassword(me, body.getCurrentPassword(), body.getNewPassword());
        return ResponseEntity.noContent().headers(cookies.open(session)).build();
    }

    @Override
    public ResponseEntity<Void> closeOtherSessions(String csrf) {
        account.closeOtherSessions(CurrentUser.require());
        return ResponseEntity.noContent().build();
    }

    @Override
    public ResponseEntity<Void> deleteAccount(String csrf, DeleteAccountRequest body) {
        CurrentUser me = CurrentUser.require();
        limiter.beforePasswordCheck(me.sessionId());
        account.delete(me, body.getPassword());
        return ResponseEntity.noContent().headers(cookies.cleared()).build();
    }

    /** The account may have been deleted after the session was checked. */
    private User currentUser() {
        return users.findById(CurrentUser.requireId()).orElseThrow(CurrentUser::unauthenticated);
    }
}
