package xyz.fdt.ciolaflix.admin;

import java.util.Locale;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RestController;
import xyz.fdt.ciolaflix.api.AdminApi;
import xyz.fdt.ciolaflix.api.model.UserPage;
import xyz.fdt.ciolaflix.auth.UserMapper;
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
        Page<UserRepository.Summary> found = users.search(text, PageRequest.of(page - 1, PAGE_SIZE));
        return ResponseEntity.ok(new UserPage(found.map(UserMapper::toAdminUser).getContent(), page,
                found.getTotalPages(), Math.toIntExact(found.getTotalElements())));
    }
}
