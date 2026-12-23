package xyz.fdt.ciolaflix.profile;

import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.RestController;
import xyz.fdt.ciolaflix.api.ProfileApi;
import xyz.fdt.ciolaflix.api.model.Locale;
import xyz.fdt.ciolaflix.api.model.UpdateProfileRequest;
import xyz.fdt.ciolaflix.api.model.UserProfile;
import xyz.fdt.ciolaflix.auth.User;
import xyz.fdt.ciolaflix.auth.UserRepository;
import xyz.fdt.ciolaflix.shared.ApiException;
import xyz.fdt.ciolaflix.shared.CurrentUser;

@RestController
class ProfileController implements ProfileApi {

    private final UserRepository users;

    ProfileController(UserRepository users) {
        this.users = users;
    }

    @Override
    public ResponseEntity<UserProfile> getMe() {
        return ResponseEntity.ok(currentUser().toProfile());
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
            user.setPreferredLocale(Locale.fromValue(body.getPreferredLocale().getValue()));
        }
        return ResponseEntity.ok(user.toProfile());
    }

    /** Il token può sopravvivere per qualche minuto a un account eliminato. */
    private User currentUser() {
        return users.findById(CurrentUser.requireId()).orElseThrow(CurrentUser::unauthenticated);
    }
}
