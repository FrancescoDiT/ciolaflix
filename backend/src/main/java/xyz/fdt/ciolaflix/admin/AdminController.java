package xyz.fdt.ciolaflix.admin;

import java.time.ZoneOffset;
import java.util.Locale;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RestController;
import xyz.fdt.ciolaflix.api.AdminApi;
import xyz.fdt.ciolaflix.api.model.AdminUser;
import xyz.fdt.ciolaflix.api.model.UserPage;
import xyz.fdt.ciolaflix.auth.User;
import xyz.fdt.ciolaflix.auth.UserRepository;

/** SecurityConfig restricts the whole /admin path to the admin role. */
@RestController
class AdminController implements AdminApi {

    private static final int PAGE_SIZE = 20;

    private final UserRepository users;

    AdminController(UserRepository users) {
        this.users = users;
    }

    @Override
    public ResponseEntity<UserPage> getUsers(String q, Integer page) {
        String text = q == null ? "" : q.strip().toLowerCase(Locale.ROOT);
        Page<User> found = users.search(text, PageRequest.of(page - 1, PAGE_SIZE));
        return ResponseEntity.ok(new UserPage(found.map(AdminController::toDto).getContent(), page,
                found.getTotalPages(), Math.toIntExact(found.getTotalElements())));
    }

    private static AdminUser toDto(User user) {
        return new AdminUser(user.getId(), user.getEmail(), user.getFirstName(), user.getLastName(),
                user.getPreferredLocale(), user.getRole(), user.getCreatedAt().atOffset(ZoneOffset.UTC));
    }
}
