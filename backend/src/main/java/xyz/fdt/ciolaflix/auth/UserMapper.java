package xyz.fdt.ciolaflix.auth;

import java.time.ZoneOffset;
import xyz.fdt.ciolaflix.api.model.AdminUser;
import xyz.fdt.ciolaflix.api.model.Locale;
import xyz.fdt.ciolaflix.api.model.UserProfile;
import xyz.fdt.ciolaflix.api.model.UserRole;
import xyz.fdt.ciolaflix.shared.Role;

/** Between the stored user and the contract. */
public final class UserMapper {

    private UserMapper() {
    }

    public static UserProfile toProfile(User user) {
        return new UserProfile(user.getId(), user.getEmail(), user.getFirstName(), user.getLastName(),
                toLocale(user.getPreferredLocale()), toContract(user.getRole()));
    }

    public static AdminUser toAdminUser(UserRepository.Summary user) {
        return new AdminUser(user.id(), user.email(), user.firstName(), user.lastName(),
                toLocale(user.preferredLocale()), toContract(user.role()), user.createdAt().atOffset(ZoneOffset.UTC));
    }

    public static AdminUser toAdminUser(User user) {
        return toAdminUser(new UserRepository.Summary(user.getId(), user.getEmail(), user.getFirstName(),
                user.getLastName(), user.getPreferredLocale(), user.getRole(), user.getCreatedAt()));
    }

    public static Language toLanguage(Locale locale) {
        return Language.valueOf(locale.name());
    }

    private static Locale toLocale(Language language) {
        return Locale.valueOf(language.name());
    }

    private static UserRole toContract(Role role) {
        return UserRole.valueOf(role.name());
    }
}
